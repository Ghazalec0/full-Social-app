
import { Types } from "mongoose";
import { NOTIFICATION_TYPE } from "../../common/enums";
import { PUBLIC_USER } from "../../common/utils/user.utils";
import { isBlockedBetween } from "../../common/utils/user.utils";
import { userRepo } from "../../DB/Models/user/user.repository";
import notificationService from "../Notification/notification.service";
import { requestRepo, RequestRepository } from "../../DB/Models/request/request.repository";
import { BadRequestException, ConflictException, IRequest, NotFoundException, UnAuthorizedException } from "../../common";
import { userFriendRepo, UserFriendRepository } from "../../DB/Models/user-friend/user-friend.repository";

class RequestService {
  constructor(
    private readonly requestRepository: RequestRepository,
    private readonly userFriendRepository: UserFriendRepository
) {}

  /*
   * @params senderId >> sender [from token]
   * @params receiverId >> receiver [from req.params]
   * */
  async sendRequest(senderId: Types.ObjectId, receiverId: Types.ObjectId) {
    if (senderId.toString() == receiverId.toString()) throw new BadRequestException('not allowed to send request to yourself');
    // todo >> 1. check block users
    if (!(await userRepo.getOne({ _id: receiverId })) || (await isBlockedBetween(senderId, receiverId))) throw new NotFoundException('user not found');
    // 2. check user friends
    const userFriendExist = await this.userFriendRepository.getOne({
  $or: [
    { user: senderId, friend: receiverId },
    { user: receiverId, friend: senderId }
  ]
     });

if (userFriendExist) throw new BadRequestException('you are already friends');
    // 3. check have request [sender send request or receiver]
    const requestExist = await this.requestRepository.getOne({
      $or: [
        {sender: senderId, receiver: receiverId},
        {sender: receiverId, receiver: senderId}
      ]
    })
    if (requestExist) throw new ConflictException('Request already exists')
    // 4. if no, create request
    const request = await this.requestRepository.create({
        sender: senderId,
        receiver: receiverId
    })
    // 5- send notifcation to receiver
    await notificationService.notify(NOTIFICATION_TYPE.friendRequest, senderId, receiverId);
    return request;
  };

  async acceptRequest(userId: Types.ObjectId, id: Types.ObjectId) {
  // 1. check request existence
  const requestExist = await this.requestRepository.getOne({ _id: id });
  if (!requestExist) throw new NotFoundException('Request not found');
  
  // 2. check if receiver is allowed to accept request
  if (!requestExist.receiver.equals(userId)) throw new UnAuthorizedException('You are not allowed to accept request');
  
  // 3. delete from request's table
  await this.requestRepository.deleteOne({ _id: id });
  
  // 4. create user-friend table
  await this.userFriendRepository.create({
    user: userId,
    friend: requestExist.sender
  });
  await notificationService.notify(NOTIFICATION_TYPE.friendAccept, userId, requestExist.sender);
  };

 async declineRequest2(userId: Types.ObjectId, id: Types.ObjectId) {
  // 1 query to DB >> check existence and sender, receiver
  const { deletedCount } = await this.requestRepository.deleteOne({
    _id: id,
    $or: [{ sender: userId }, { receiver: userId }]
    }); // 0 >> 1
    
    // general error message >> throw err [request not found or you are not allowed to decline this request]
    if (deletedCount === 0)
        throw new BadRequestException('request not found or you are not allowed to decline this request');
    };

 async list(userId: string) {
    const [incoming, outgoing] = await Promise.all([
      this.requestRepository.getAll({ receiver: userId } as any, {}, { sort: { createdAt: -1 }, populate: { path: 'sender', select: PUBLIC_USER } }),
      this.requestRepository.getAll({ sender: userId } as any, {}, { sort: { createdAt: -1 }, populate: { path: 'receiver', select: PUBLIC_USER } }),
    ]);
    return { incoming: incoming.filter((r: any) => r.sender), outgoing: outgoing.filter((r: any) => r.receiver) };
  }

 async updateFriend(userId: string, friendId: string, data: { closeFriend?: boolean; relationship?: string | null }) {
    const update: any = {};
    if (data.closeFriend !== undefined) update[data.closeFriend ? "$addToSet" : "$pull"] = { closeBy: userId };
    if (data.relationship === null) update.$unset = { relationship: 1 };
    else if (data.relationship) update.relationship = data.relationship;
    const doc = await this.userFriendRepository.updateOne(
      { $or: [{ user: userId, friend: friendId }, { user: friendId, friend: userId }] } as any,
      update,
    );
    if (!doc) throw new NotFoundException("you are not friends");
    return doc;
  }

 async removeFriend(userId: Types.ObjectId, friendId: Types.ObjectId) {
    if (userId.equals(friendId)) throw new BadRequestException('you are not allowed to remove yourself');
    // 1. delete from user friend table
    const { deletedCount } = await this.userFriendRepository.deleteOne({
    $or: [
      { user: userId, friend: friendId },
      { user: friendId, friend: userId }
    ]
  });
  
  if (deletedCount === 0)
    throw new NotFoundException("you are not friends");
 };
}

// apllay >> DI >>>>>> Dependance injection
export default new RequestService(requestRepo,userFriendRepo)