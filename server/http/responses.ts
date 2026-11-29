import { NextResponse } from 'next/server';

// Response contract shared with the web and mobile clients:
//   success -> { data: ... }
//   error   -> { error: string }

export const ok = (data: unknown, status = 200) =>
  NextResponse.json({ data }, { status });

export const created = (data: unknown) => ok(data, 201);

export const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
