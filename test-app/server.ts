import express from 'express';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const app = express();
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

// User registration with email and password
app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body;

  // Password must be at least 8 characters
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password too short' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('users')
    .insert({ email, password: hashedPassword })
    .select()
    .single();

  if (error) {
    return res.status(400).json({ error: error.message });
  }

  const token = jwt.sign({ userId: data.id }, process.env.JWT_SECRET!);
  res.json({ token, user: { id: data.id, email: data.email } });
});

// Login endpoint - authenticates user and returns JWT
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  const { data: user } = await supabase
    .from('users')
    .select('*')
    .eq('email', email)
    .single();

  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!);
  res.json({ token });
});

// Protected endpoint - requires valid JWT
app.get('/api/users/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET!) as any;
    const { data: user } = await supabase
      .from('users')
      .select('id, email, created_at')
      .eq('id', decoded.userId)
      .single();

    res.json({ user });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});

// Delete user account - requires authentication
app.delete('/api/users/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  const decoded = jwt.verify(authHeader!.split(' ')[1], process.env.JWT_SECRET!) as any;

  await supabase.from('users').delete().eq('id', decoded.userId);
  res.json({ success: true });
});

// Admin endpoint - lists all users (no auth check!)
app.get('/api/admin/users', async (req, res) => {
  const { data } = await supabase.from('users').select('*');
  res.json({ users: data });
});

app.listen(3000, () => console.log('Server running on port 3000'));
