import { NextRequest, NextResponse } from "next/server";

const platformKeys = {
  QUIZ: process.env.PLATFORM_QUIZ_API_KEY,
  HOTSPOT: process.env.PLATFORM_HOTSPOT_API_KEY,
  PAMENTO: process.env.PLATFORM_PAMENTO_API_KEY,
  EXPLORE: process.env.PLATFORM_EXPLORE_API_KEY,
  GIFT_CENTER: process.env.PLATFORM_GIFT_CENTER_API_KEY,
  GIFT_SHOP: process.env.PLATFORM_GIFT_SHOP_API_KEY,
  GAME: process.env.PLATFORM_GAME_API_KEY,
};

type PlatformCode = keyof typeof platformKeys;

export function requirePlatform(request: NextRequest): { code: PlatformCode } | NextResponse {
  const code = (request.headers.get("x-platform-code") ?? request.headers.get("x-platform")) as PlatformCode | null;
  const providedKey =
    request.headers.get("x-platform-key") ?? request.headers.get("x-api-key") ?? request.headers.get("authorization")?.replace(/bearer\s+/i, "");

  if (!code || !(code in platformKeys)) {
    return NextResponse.json({ error: "Unknown platform" }, { status: 400 });
  }

  const expectedKey = platformKeys[code];
  if (!expectedKey || !providedKey || providedKey.trim() !== expectedKey.trim()) {
    return NextResponse.json({ error: "Invalid platform credentials" }, { status: 401 });
  }

  return { code };
}
