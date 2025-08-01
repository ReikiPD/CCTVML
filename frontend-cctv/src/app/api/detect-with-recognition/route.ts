import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    // Forward the request to the backend Node.js server for multi-feature recognition
    const formData = await request.formData();

    // Get authorization header
    const authHeader = request.headers.get("authorization");

    // Forward to backend
    const backendResponse = await fetch(
      "http://localhost:5000/api/detect-with-recognition",
      {
        method: "POST",
        headers: {
          Authorization: authHeader || "",
        },
        body: formData,
      }
    );

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error("Backend error:", backendResponse.status, errorText);
      return NextResponse.json(
        { error: "Backend request failed", detail: errorText },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("API route error:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
