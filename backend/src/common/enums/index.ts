export enum SYS_ROLE {
  user,
  admin,
}
export enum SYS_GENDER {
  male,
  female,
}
export enum SYS_PROVIDER {
  system,
  google,
}

export enum SYS_REACTION {
  like,
  love,
  haha,
  wow,
  sad,
  angry,
}

export enum ON_MODEL {
  Post = "Post",
  Comment = "Comment",
  Reel = "Reel",
  Story = "Story",
}


export enum SUS_USER_RELATION {
  son = 'son',
  sister = 'sister',
  brother = 'brother',
  father = 'father',
}
export enum POST_PRIVACY {
  public = "public",
  friends = "friends",
}

export enum NOTIFICATION_TYPE {
  friendRequest = "friend_request",
  friendAccept = "friend_accept",
  reaction = "reaction",
  comment = "comment",
  reply = "reply",
  mention = "mention",
  share = "share",
  group = "group",
  storyReaction = "story_reaction",
  reelReaction = "reel_reaction",
  reelComment = "reel_comment",
  storyReply = "story_reply",
}
