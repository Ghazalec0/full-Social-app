import z from "zod";

const id = z.string().regex(/^[a-f\d]{24}$/i, "invalid id");
const name = z.string().trim().min(2).max(40);

export const createGroupSchema = z.object({ group: name, participants: z.array(id).min(1).max(50) });
export const updateGroupSchema = z.object({ group: name });
export const membersSchema = z.object({ participants: z.array(id).min(1).max(50) });

export const editMessageSchema = z.object({ content: z.string().trim().min(1).max(2000) });
