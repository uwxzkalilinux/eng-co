import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (session.user.role === "ENGINEER" && task.engineerId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const formData = await req.formData();
  const file = formData.get("file") as File;
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

  const allowedTypes = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ error: "Invalid file type" }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large. Max 10MB." }, { status: 400 });
  }

  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const uploaded = await new Promise<any>((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: `construction-pm/tasks/${id}`, resource_type: file.type === "application/pdf" ? "raw" : "image" },
      (error, result) => { if (error) reject(error); else resolve(result); }
    ).end(buffer);
  });

  const attachment = await prisma.attachment.create({
    data: { filename: file.name, url: uploaded.secure_url, publicId: uploaded.public_id, fileType: file.type, fileSize: file.size, taskId: id, uploadedById: session.user.id },
    include: { uploadedBy: { select: { name: true, nameAr: true } } },
  });

  await prisma.activityLog.create({
    data: {
      action: "ATTACHMENT_UPLOADED",
      description: `File "${file.name}" uploaded as proof of work`,
      descriptionAr: `تم رفع الملف "${file.name}" كدليل على إتمام العمل`,
      userId: session.user.id,
      taskId: id,
    },
  });

  return NextResponse.json(attachment, { status: 201 });
}
