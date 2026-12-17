import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { Tag } from "@/models/Tag";
import { Category } from "@/models/Category";
import { getAdminSession } from "@/lib/auth";
import { getCached, setCached, invalidateCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const MAX_TAGS = 15;
const MAX_TAG_NAME_LENGTH = 20;
const TAGS_CACHE_KEY = "tags";

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET() {
  try {
    const cached = getCached<any[]>(TAGS_CACHE_KEY);
    if (cached) {
      return NextResponse.json({ tags: cached });
    }

    await connectDB();
    const tags = await Tag.find().sort({ order: 1, name: 1 }).lean();
    setCached(TAGS_CACHE_KEY, tags);
    return NextResponse.json({ tags });
  } catch (error: any) {
    return NextResponse.json({ tags: [], error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Tag name is required" }, { status: 400 });
    }
    if (name.length > MAX_TAG_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Tag name must be ${MAX_TAG_NAME_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    const slug = toSlug(name);
    if (!slug) {
      return NextResponse.json({ error: "Invalid tag name" }, { status: 400 });
    }

    await connectDB();
    const [existing, count] = await Promise.all([
      Tag.findOne({
        $or: [
          { slug },
          { name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") } },
        ],
      }).lean(),
      Tag.countDocuments(),
    ]);
    if (existing) {
      return NextResponse.json(
        { error: "A tag with this name already exists" },
        { status: 409 }
      );
    }

    if (count >= MAX_TAGS) {
      return NextResponse.json(
        { error: `Maximum limit of ${MAX_TAGS} tags reached.` },
        { status: 400 }
      );
    }

    const tag = await Tag.create({
      name,
      slug,
      order: typeof body.order === "number" ? body.order : count + 1,
    });

    invalidateCache(TAGS_CACHE_KEY);
    return NextResponse.json({ tag }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const id = typeof body._id === "string" ? body._id : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!id || !name) {
      return NextResponse.json(
        { error: "Tag ID and name are required" },
        { status: 400 }
      );
    }
    if (name.length > MAX_TAG_NAME_LENGTH) {
      return NextResponse.json(
        { error: `Tag name must be ${MAX_TAG_NAME_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    const slug = toSlug(name);
    if (!slug) {
      return NextResponse.json({ error: "Invalid tag name" }, { status: 400 });
    }

    await connectDB();
    const current = await Tag.findById(id);
    if (!current) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    const duplicate = await Tag.findOne({
      _id: { $ne: id },
      $or: [
        { slug },
        { name: { $regex: new RegExp(`^${escapeRegex(name)}$`, "i") } },
      ],
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "Another tag with this name already exists" },
        { status: 409 }
      );
    }

    const oldName = current.name;
    current.name = name;
    current.slug = slug;
    if (typeof body.order === "number") {
      current.order = body.order;
    }
    await current.save();

    if (oldName !== name) {
      await Category.updateMany(
        { tags: oldName },
        { $set: { "tags.$[elem]": name } },
        { arrayFilters: [{ elem: oldName }] }
      );
    }

    invalidateCache(TAGS_CACHE_KEY, "categories");
    return NextResponse.json({ tag: current });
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
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Tag ID is required" }, { status: 400 });
    }

    await connectDB();
    const tag = await Tag.findByIdAndDelete(id);
    if (!tag) {
      return NextResponse.json({ error: "Tag not found" }, { status: 404 });
    }

    await Category.updateMany({ tags: tag.name }, { $pull: { tags: tag.name } });

    invalidateCache(TAGS_CACHE_KEY, "categories");
    return NextResponse.json({ deleted: true, name: tag.name });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
