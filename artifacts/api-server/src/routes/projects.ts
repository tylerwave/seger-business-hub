import { Router, type IRouter } from "express";
import {
  db,
  projectFoldersTable,
  notesTable,
  insertProjectFolderSchema,
} from "@workspace/db";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

const router: IRouter = Router();

router.get("/projects/folders", async (req, res, next) => {
  try {
    const parentIdRaw = req.query["parentId"];
    const where =
      parentIdRaw === undefined
        ? undefined
        : parentIdRaw === "null" || parentIdRaw === ""
          ? isNull(projectFoldersTable.parentId)
          : eq(projectFoldersTable.parentId, z.coerce.number().parse(parentIdRaw));
    const rows = await db
      .select()
      .from(projectFoldersTable)
      .where(where)
      .orderBy(asc(projectFoldersTable.name));
    res.json(rows);
  } catch (e) {
    next(e);
  }
});

router.post("/projects/folders", async (req, res, next) => {
  try {
    const data = insertProjectFolderSchema.parse(req.body);
    const [row] = await db.insert(projectFoldersTable).values(data).returning();
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.get("/projects/folders/tree", async (_req, res, next) => {
  try {
    const folders = await db
      .select()
      .from(projectFoldersTable)
      .orderBy(asc(projectFoldersTable.name));
    const counts = await db
      .select({
        folderId: notesTable.folderId,
        count: sql<number>`count(*)::int`,
      })
      .from(notesTable)
      .groupBy(notesTable.folderId);
    const countMap = new Map<number, number>();
    for (const c of counts) {
      if (c.folderId !== null) countMap.set(c.folderId, Number(c.count));
    }
    type Node = {
      id: number;
      name: string;
      parentId: number | null;
      color: string | null;
      noteCount: number;
      children: Node[];
    };
    const nodes = new Map<number, Node>();
    for (const f of folders) {
      nodes.set(f.id, {
        id: f.id,
        name: f.name,
        parentId: f.parentId,
        color: f.color,
        noteCount: countMap.get(f.id) ?? 0,
        children: [],
      });
    }
    const roots: Node[] = [];
    for (const node of nodes.values()) {
      if (node.parentId !== null && nodes.has(node.parentId)) {
        nodes.get(node.parentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    res.json(roots);
  } catch (e) {
    next(e);
  }
});

router.patch("/projects/folders/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    const data = insertProjectFolderSchema.partial().parse(req.body);
    const [row] = await db
      .update(projectFoldersTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(projectFoldersTable.id, id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e) {
    next(e);
  }
});

router.delete("/projects/folders/:id", async (req, res, next) => {
  try {
    const id = z.coerce.number().parse(req.params["id"]);
    await db.delete(projectFoldersTable).where(eq(projectFoldersTable.id, id));
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
});

export default router;
