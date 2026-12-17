import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { SiteSettings } from "@/models/SiteSettings";
import { getAdminSession } from "@/lib/auth";
import { getCached, setCached, invalidateCache, invalidateCachePrefix } from "@/lib/cache";

export const dynamic = "force-dynamic";

const SETTINGS_CACHE_KEY = "settings";

export async function GET() {
  try {
    const cached = getCached<Record<string, any>>(SETTINGS_CACHE_KEY);
    if (cached) {
      return NextResponse.json({ settings: cached });
    }

    await connectDB();
    const settings = await SiteSettings.findOne().lean();
    if (!settings) {
      return NextResponse.json({ settings: null }, { status: 404 });
    }

    const obj: Record<string, any> = { ...settings };
    if (!obj.googlePlaceId && process.env.GOOGLE_PLACE_ID) {
      obj.googlePlaceId = process.env.GOOGLE_PLACE_ID;
    }
    obj.googleApiKey = "••••••••••••••••••••••••••••••••••••";
    if (!obj.phone && process.env.NEXT_PUBLIC_CONTACT_PHONE) {
      obj.phone = process.env.NEXT_PUBLIC_CONTACT_PHONE;
    }
    if (!obj.whatsappRouting && process.env.NEXT_PUBLIC_WHATSAPP_NUMBER) {
      obj.whatsappRouting = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
    }

    setCached(SETTINGS_CACHE_KEY, obj);
    return NextResponse.json({ settings: obj });
  } catch (error: any) {
    return NextResponse.json({ settings: null, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const raw = await request.json();
    const protectedFields = new Set([
      "_id",
      "__v",
      "createdAt",
      "updatedAt",
      "googlePlaceId",
      "googleApiKey",
    ]);
    const allowedKeys = Object.keys(SiteSettings.schema.paths).filter(
      (k) => !protectedFields.has(k) && !k.includes(".")
    );
    const data: Record<string, any> = {};
    for (const key of allowedKeys) {
      if (Object.prototype.hasOwnProperty.call(raw, key) && raw[key] !== undefined) {
        data[key] = raw[key];
      }
    }
    await connectDB();

    const updated = await SiteSettings.findOneAndUpdate({}, data, {
      new: true,
      upsert: true,
    });
    invalidateCache(SETTINGS_CACHE_KEY);
    invalidateCachePrefix("reviews:");
    return NextResponse.json({ settings: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
