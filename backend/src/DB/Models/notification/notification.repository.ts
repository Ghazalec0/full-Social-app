import { INotification } from "../../../common";
import { AbstractRepository } from "../../abstract.repository";
import { Notification } from "./notification.model";

export class NotificationRepository extends AbstractRepository<INotification> {
  constructor() {
    super(Notification);
  }
}

export const notificationRepo = new NotificationRepository();
