import z from "zod";
import { SUS_USER_RELATION } from "../../common/enums";

export const friendSchema = z.object({
  closeFriend: z.boolean().optional(),
  relationship: z.enum(SUS_USER_RELATION).nullable().optional(),
});
