import { Types } from "mongoose";
import { UserReactionRepository } from "../../DB/Models/user-reaction/user-reaction.repository";
import { AddReactionDTO } from "../dto";
import { NotFoundException } from "../utils/error.utils";
import { ON_MODEL } from "../enums";

const userReactionRepository = new UserReactionRepository();

// same reaction >> remove , different >> update , none >> create
export const addReaction = async (
  addReactionDTO: AddReactionDTO,
  userId: Types.ObjectId,
  repo: { model: any; updateOne: any },
  onModel: ON_MODEL,
) => {
  const doc = await repo.model.findById(addReactionDTO.id);
  if (!doc) throw new NotFoundException(`${repo.model.modelName} not found`);

  const filter = { onModel, refId: addReactionDTO.id, userId };
  const existing = await userReactionRepository.getOne(filter);
  let added = false;

  if (!existing) {
    await userReactionRepository.create({ ...filter, reaction: addReactionDTO.reaction });
    await repo.updateOne({ _id: addReactionDTO.id }, { $inc: { reactionsCount: 1 } });
    added = true;
  } else if (existing.reaction === addReactionDTO.reaction) {
    await userReactionRepository.deleteOne({ _id: existing._id });
    await repo.updateOne({ _id: addReactionDTO.id }, { $inc: { reactionsCount: -1 } });
  } else {
    await userReactionRepository.updateOne({ _id: existing._id }, { reaction: addReactionDTO.reaction });
  }
  return { doc, added };
};
