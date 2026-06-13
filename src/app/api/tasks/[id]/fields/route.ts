import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const fieldValueSchema = z.object({
  values: z.array(z.object({ fieldId: z.string(), value: z.string() })),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  if (task.engineerId !== session.user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = fieldValueSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const results = await Promise.all(
    parsed.data.values.map((fv) =>
      prisma.taskFieldValue.upsert({
        where: { fieldId_taskId: { fieldId: fv.fieldId, taskId: id } },
        create: { fieldId: fv.fieldId, taskId: id, value: fv.value, userId: session.user.id },
        update: { value: fv.value },
      })
    )
  );

  return NextResponse.json(results);
}
