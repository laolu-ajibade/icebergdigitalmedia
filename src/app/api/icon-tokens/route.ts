import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { IconToken } from "@/models/IconToken";
import { Category } from "@/models/Category";
import { getAdminSession } from "@/lib/auth";
import { categoryIconMap } from "@/lib/icons";
import { initialIconTokens } from "@/lib/seed";
import { getCached, setCached, invalidateCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const MAX_ICON_TOKENS = 15;
const MAX_ICON_LABEL_LENGTH = 20;
const ICON_TOKENS_CACHE_KEY = "icon-tokens";

export async function GET() {
  try {
    const cached = getCached<any[]>(ICON_TOKENS_CACHE_KEY);
    if (cached) {
      return NextResponse.json({ iconTokens: cached });
    }

    await connectDB();
    let iconTokens = await IconToken.find().sort({ order: 1, label: 1 }).lean();
    if (iconTokens.length === 0) {
      await IconToken.insertMany(initialIconTokens);
      iconTokens = await IconToken.find().sort({ order: 1, label: 1 }).lean();
    }
    setCached(ICON_TOKENS_CACHE_KEY, iconTokens);
    return NextResponse.json({ iconTokens });
  } catch (error: any) {
    return NextResponse.json(
      { iconTokens: [], error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const label = typeof body.label === "string" ? body.label.trim() : "";
    const iconName =
      typeof body.iconName === "string" ? body.iconName.trim() : "";

    if (!label || !iconName) {
      return NextResponse.json(
        { error: "Label and icon are required" },
        { status: 400 }
      );
    }
    if (label.length > MAX_ICON_LABEL_LENGTH) {
      return NextResponse.json(
        { error: `Label must be ${MAX_ICON_LABEL_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    if (!categoryIconMap[iconName]) {
      return NextResponse.json(
        { error: "Selected icon is not in the supported Lucide icon registry" },
        { status: 400 }
      );
    }

    await connectDB();
    const [existing, count] = await Promise.all([
      IconToken.findOne({ iconName }).lean(),
      IconToken.countDocuments(),
    ]);
    if (existing) {
      return NextResponse.json(
        { error: `An icon token for "${iconName}" already exists` },
        { status: 409 }
      );
    }

    if (count >= MAX_ICON_TOKENS) {
      return NextResponse.json(
        { error: `Maximum limit of ${MAX_ICON_TOKENS} icon tokens reached.` },
        { status: 400 }
      );
    }

    const iconToken = await IconToken.create({
      label,
      iconName,
      order: typeof body.order === "number" ? body.order : count + 1,
    });

    invalidateCache(ICON_TOKENS_CACHE_KEY);
    return NextResponse.json({ iconToken }, { status: 201 });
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
    const label = typeof body.label === "string" ? body.label.trim() : "";
    const iconName =
      typeof body.iconName === "string" ? body.iconName.trim() : "";

    if (!id || !label || !iconName) {
      return NextResponse.json(
        { error: "Icon token ID, label, and icon are required" },
        { status: 400 }
      );
    }
    if (label.length > MAX_ICON_LABEL_LENGTH) {
      return NextResponse.json(
        { error: `Label must be ${MAX_ICON_LABEL_LENGTH} characters or fewer` },
        { status: 400 }
      );
    }

    if (!categoryIconMap[iconName]) {
      return NextResponse.json(
        { error: "Selected icon is not in the supported Lucide icon registry" },
        { status: 400 }
      );
    }

    await connectDB();
    const current = await IconToken.findById(id);
    if (!current) {
      return NextResponse.json(
        { error: "Icon token not found" },
        { status: 404 }
      );
    }

    const duplicate = await IconToken.findOne({
      _id: { $ne: id },
      iconName,
    });
    if (duplicate) {
      return NextResponse.json(
        { error: `Another icon token already uses "${iconName}"` },
        { status: 409 }
      );
    }

    const oldIconName = current.iconName;
    current.label = label;
    current.iconName = iconName;
    if (typeof body.order === "number") {
      current.order = body.order;
    }
    await current.save();

    if (oldIconName !== iconName) {
      await Category.updateMany(
        { iconName: oldIconName },
        { $set: { iconName } }
      );
    }

    invalidateCache(ICON_TOKENS_CACHE_KEY, "categories");
    return NextResponse.json({ iconToken: current });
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
      return NextResponse.json(
        { error: "Icon token ID is required" },
        { status: 400 }
      );
    }

    await connectDB();
    const iconToken = await IconToken.findByIdAndDelete(id);
    if (!iconToken) {
      return NextResponse.json(
        { error: "Icon token not found" },
        { status: 404 }
      );
    }

    await Category.updateMany(
      { iconName: iconToken.iconName },
      { $set: { iconName: "Package" } }
    );

    invalidateCache(ICON_TOKENS_CACHE_KEY, "categories");
    return NextResponse.json({ deleted: true, iconName: iconToken.iconName });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
