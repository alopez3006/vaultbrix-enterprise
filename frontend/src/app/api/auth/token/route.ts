/**
 * Token Exchange API Route
 * ========================
 * Server-side route to exchange NextAuth session for Vaultbrix JWT.
 * This keeps the FRONTEND_SECRET secure on the server.
 */

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";

// Use server-side env var (not NEXT_PUBLIC_) for runtime configuration
const API_BASE_URL = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:4100";
const FRONTEND_SECRET = process.env.FRONTEND_SECRET || "dev-frontend-secret-change-in-production";

export async function POST() {
  try {
    // Get the current session
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    // Exchange session for Vaultbrix JWT
    const response = await fetch(`${API_BASE_URL}/auth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Frontend-Secret": FRONTEND_SECRET,
      },
      body: JSON.stringify({
        email: session.user.email,
        name: session.user.name || undefined,
        image: session.user.image || undefined,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("[Token Exchange] Failed:", data);
      return NextResponse.json(
        { error: data.error || "Token exchange failed" },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[Token Exchange] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
