const express = require("express");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: "100kb" }));

app.get("/api/config", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ""
  });
});

async function authenticate(req, res, next) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  if (!token) {
    return res.status(401).json({ error: "You must sign in first." });
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  if (!url || !key) {
    return res.status(503).json({ error: "Supabase is not configured yet." });
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data.user) {
    return res.status(401).json({ error: "Your session is invalid or expired." });
  }

  req.supabase = supabase;
  req.user = data.user;
  next();
}

function validateText(value, field, maxLength = 200) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    return field + " must contain between 1 and " + maxLength + " characters.";
  }
  return null;
}

function validateDate(value, field) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + "T00:00:00Z"))) {
    return field + " must be a valid date.";
  }
  return null;
}

app.get("/api/tasks", authenticate, async (req, res) => {
  const { data, error } = await req.supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.post("/api/tasks", authenticate, async (req, res) => {
  const { title, description = "", due_date = null, priority = "medium" } = req.body;
  const titleError = validateText(title, "Title", 120);
  const dateError = validateDate(due_date, "Due date");

  if (titleError || dateError) return res.status(400).json({ error: titleError || dateError });
  if (typeof description !== "string" || description.length > 2000) return res.status(400).json({ error: "Description is too long." });
  if (!["low", "medium", "high"].includes(priority)) return res.status(400).json({ error: "Invalid priority." });

  const { data, error } = await req.supabase
    .from("tasks")
    .insert({ user_id: req.user.id, title: title.trim(), description: description.trim(), due_date: due_date || null, priority })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

app.patch("/api/tasks/:id", authenticate, async (req, res) => {
  const allowed = ["title", "description", "due_date", "priority", "completed"];
  const update = {};

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(req.body, key)) update[key] = req.body[key];
  }

  if (!Object.keys(update).length) return res.status(400).json({ error: "No valid fields supplied." });
  if (update.title !== undefined) {
    const error = validateText(update.title, "Title", 120);
    if (error) return res.status(400).json({ error });
    update.title = update.title.trim();
  }
  if (update.description !== undefined && (typeof update.description !== "string" || update.description.length > 2000)) return res.status(400).json({ error: "Description is too long." });
  if (update.due_date !== undefined) {
    const error = validateDate(update.due_date, "Due date");
    if (error) return res.status(400).json({ error });
    update.due_date = update.due_date || null;
  }
  if (update.priority !== undefined && !["low", "medium", "high"].includes(update.priority)) return res.status(400).json({ error: "Invalid priority." });
  if (update.completed !== undefined && typeof update.completed !== "boolean") return res.status(400).json({ error: "Completed must be true or false." });

  const { data, error } = await req.supabase.from("tasks").update(update).eq("id", req.params.id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.delete("/api/tasks/:id", authenticate, async (req, res) => {
  const { error } = await req.supabase.from("tasks").delete().eq("id", req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});

app.get("/api/plans", authenticate, async (req, res) => {
  const { data, error } = await req.supabase
    .from("plans")
    .select("*")
    .order("start_date", { ascending: true, nullsFirst: false });

  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.post("/api/plans", authenticate, async (req, res) => {
  const { title, description = "", start_date = null, end_date = null, status = "planned" } = req.body;
  const titleError = validateText(title, "Title", 120);
  const startError = validateDate(start_date, "Start date");
  const endError = validateDate(end_date, "End date");

  if (titleError || startError || endError) return res.status(400).json({ error: titleError || startError || endError });
  if (typeof description !== "string" || description.length > 3000) return res.status(400).json({ error: "Description is too long." });
  if (!["planned", "in_progress", "completed"].includes(status)) return res.status(400).json({ error: "Invalid plan status." });
  if (start_date && end_date && end_date < start_date) return res.status(400).json({ error: "End date cannot be before start date." });

  const { data, error } = await req.supabase
    .from("plans")
    .insert({ user_id: req.user.id, title: title.trim(), description: description.trim(), start_date: start_date || null, end_date: end_date || null, status })
    .select()
    .single();

  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json(data);
});

app.patch("/api/plans/:id", authenticate, async (req, res) => {
  const allowed = ["title", "description", "start_date", "end_date", "status"];
  const update = {};

  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(req.body, key)) update[key] = req.body[key];
  }

  if (!Object.keys(update).length) return res.status(400).json({ error: "No valid fields supplied." });
  if (update.title !== undefined) {
    const error = validateText(update.title, "Title", 120);
    if (error) return res.status(400).json({ error });
    update.title = update.title.trim();
  }
  if (update.description !== undefined && (typeof update.description !== "string" || update.description.length > 3000)) return res.status(400).json({ error: "Description is too long." });
  for (const field of ["start_date", "end_date"]) {
    if (update[field] !== undefined) {
      const error = validateDate(update[field], field);
      if (error) return res.status(400).json({ error });
      update[field] = update[field] || null;
    }
  }
  if (update.status !== undefined && !["planned", "in_progress", "completed"].includes(update.status)) return res.status(400).json({ error: "Invalid plan status." });

  const { data: existing, error: existingError } = await req.supabase.from("plans").select("start_date,end_date").eq("id", req.params.id).single();
  if (existingError) return res.status(404).json({ error: "Plan not found." });
  const start = update.start_date !== undefined ? update.start_date : existing.start_date;
  const end = update.end_date !== undefined ? update.end_date : existing.end_date;
  if (start && end && end < start) return res.status(400).json({ error: "End date cannot be before start date." });

  const { data, error } = await req.supabase.from("plans").update(update).eq("id", req.params.id).select().single();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.delete("/api/plans/:id", authenticate, async (req, res) => {
  const { error } = await req.supabase.from("plans").delete().eq("id", req.params.id);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).end();
});

app.use(express.static(path.join(__dirname, "public")));

app.use((req, res, next) => {
  if (req.method !== "GET") return next();
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

if (require.main === module) {
  app.listen(port, () => process.stdout.write("TasksandPlans listening on port " + port + "\n"));
}

module.exports = app;
