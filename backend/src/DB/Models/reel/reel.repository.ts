import { IReel } from "../../../common";
import { AbstractRepository } from "../../abstract.repository";
import { Reel } from "./reel.model";

export class ReelRepository extends AbstractRepository<IReel> {
  constructor() {
    super(Reel);
  }
}

export const reelRepo = new ReelRepository();
