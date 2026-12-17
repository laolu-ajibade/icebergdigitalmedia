import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Category } from "@/models/Category";
import { getAdminSession } from "@/lib/auth";
import { pickFields } from "@/lib/pick";
import { getCached, setCached, invalidateCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const CATEGORIES_CACHE_KEY = "categories";

const CATEGORY_FIELDS = [
  "name",
  "slug",
  "description",
  "iconName",
  "image",
  "gallery",
  "videoUrl",
  "primaryMedia",
  "order",
  "featured",
  "tags",
] as const;

export async function GET() {
  try {
    const cached = getCached<any[]>(CATEGORIES_CACHE_KEY);
    if (cached) {
      return NextResponse.json({ categories: cached });
    }

    await connectDB();
    const categories = await Category.find().sort({ order: 1 }).lean();
    setCached(CATEGORIES_CACHE_KEY, categories);
    return NextResponse.json({ categories });
  } catch (error: any) {
    return NextResponse.json({ categories: [], error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const raw = await request.json();
    const updateFields = pickFields(raw, CATEGORY_FIELDS);
    if (!updateFields.name || !updateFields.slug) {
      return NextResponse.json({ error: "Name and slug are required" }, { status: 400 });
    }
    if (String(updateFields.name).trim().length > 40) {
      return NextResponse.json(
        { error: "Category name must be 40 characters or fewer" },
        { status: 400 }
      );
    }

    let tags = Array.isArray(updateFields.tags) ? updateFields.tags : ["Print"];
    if (typeof raw.tags === "string") {
      tags = raw.tags
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean);
    }
    updateFields.tags = tags;

    const cleanGallery = Array.isArray(updateFields.gallery)
      ? updateFields.gallery
          .map((u: unknown) => (typeof u === "string" ? u.trim() : ""))
          .filter(Boolean)
          .slice(0, 4)
      : undefined;

    if (cleanGallery !== undefined) {
      updateFields.gallery = cleanGallery;
      updateFields.image = cleanGallery[0] || (typeof updateFields.image === "string" ? updateFields.image.trim() : "") || "";
    }

    if (typeof updateFields.videoUrl === "string") {
      updateFields.videoUrl = updateFields.videoUrl.trim();
    }

    updateFields.primaryMedia =
      updateFields.primaryMedia === "video" && updateFields.videoUrl
        ? "video"
        : "image";

    await connectDB();
    const filter = raw._id ? { _id: raw._id } : { slug: updateFields.slug };
    const savedCategory = await Category.findOneAndUpdate(
      filter,
      updateFields,
      { new: true, upsert: true }
    );

    invalidateCache(CATEGORIES_CACHE_KEY);
    return NextResponse.json({ category: savedCategory }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    const id = searchParams.get("id");

    await connectDB();
    if (id) {
      await Category.findByIdAndDelete(id);
    } else if (slug) {
      await Category.findOneAndDelete({ slug });
    }

    invalidateCache(CATEGORIES_CACHE_KEY);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
