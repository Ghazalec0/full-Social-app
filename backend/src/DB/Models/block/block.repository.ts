import { IBlock } from "../../../common";
import { AbstractRepository } from "../../abstract.repository";
import { Block } from "./block.model";

export class BlockRepository extends AbstractRepository<IBlock> {
  constructor() {
    super(Block);
  }
}

export const blockRepo = new BlockRepository();
