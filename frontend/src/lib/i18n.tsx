import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";

export type Lang = "en" | "ar";

// المفتاح هو النص الإنجليزي نفسه. أي نص مالوش ترجمة بيظهر زي ما هو.
const ar: Record<string, string> = {
  // common
  Close: "إغلاق", Cancel: "إلغاء", Save: "حفظ", Delete: "حذف", Edit: "تعديل", Add: "إضافة", Added: "تمت الإضافة", Online: "متصل", Offline: "غير متصل",
  Message: "رسالة", Photo: "صورة", Photos: "صور", Public: "عام", Friends: "الأصدقاء", Post: "نشر", Posts: "المنشورات", Like: "إعجاب", Comment: "تعليق", Share: "مشاركة",
  Reply: "رد", Clear: "مسح", Block: "حظر", Unblock: "إلغاء الحظر", Enable: "تفعيل", Enabled: "مفعّل", Saved: "تم الحفظ", Language: "اللغة", Profile: "الملف الشخصي",
  // nav
  Home: "الرئيسية", Explore: "استكشاف", Messages: "الرسائل", Alerts: "الإشعارات", Notifications: "الإشعارات", Main: "التنقل الرئيسي", "Saved posts": "المنشورات المحفوظة", Settings: "الإعدادات", "Log out": "تسجيل الخروج",
  "Toggle dark mode": "تبديل الوضع الداكن", "My profile": "ملفي الشخصي", "Search people": "ابحث عن أشخاص", "No one found for “{q}”.": "لا يوجد نتائج لـ “{q}”.", "People you may know": "أشخاص قد تعرفهم", "{n} mutual": "{n} مشترك",
  "Switch language": "تغيير اللغة", "Dark mode": "الوضع الداكن", "Light mode": "الوضع الفاتح",
  // auth
  "Welcome back": "أهلاً بعودتك", "Your friends are already here.": "أصدقاؤك في انتظارك.", "Join the gathering": "انضم إلى لمّتنا", "Create your account in a minute.": "أنشئ حسابك في دقيقة.",
  "Check your email": "تحقق من بريدك الإلكتروني", "Enter the 6-digit code we sent you.": "أدخل الرمز المكوّن من 6 أرقام الذي أرسلناه لك.", "Forgot your password?": "نسيت كلمة المرور؟", "We'll email you a code to reset it.": "سنرسل لك رمزاً لإعادة تعيينها.",
  "Choose a new password": "اختر كلمة مرور جديدة", "Enter the code from your email.": "أدخل الرمز الذي وصلك على بريدك.", "Connect with friends and the people around you.": "تواصل مع أصدقائك والأشخاص من حولك.",
  Name: "الاسم", Email: "البريد الإلكتروني", "Phone (optional)": "الهاتف (اختياري)", Phone: "الهاتف", Gender: "النوع", Male: "ذكر", Female: "أنثى", Code: "الرمز", Password: "كلمة المرور", "New password": "كلمة مرور جديدة",
  "8+ characters with upper & lower case, a number and one of @#$%!?&": "8 أحرف أو أكثر مع حرف كبير وصغير ورقم وأحد الرموز @#$%!?&", "Log in": "تسجيل الدخول", "Create account": "إنشاء حساب", "Verify and continue": "تحقق وتابع",
  "Send code": "إرسال الرمز", "Change password": "تغيير كلمة المرور", "Please wait…": "من فضلك انتظر…", "Send a new code": "إرسال رمز جديد", "Forgot password?": "نسيت كلمة المرور؟", "New here?": "جديد هنا؟",
  "Create an account": "أنشئ حساباً", "Already a member?": "لديك حساب؟", "Back to login": "العودة لتسجيل الدخول", "We sent a code to {email}": "أرسلنا رمزاً إلى {email}", "Code sent to {email}": "تم إرسال الرمز إلى {email}",
  "New code sent": "تم إرسال رمز جديد", "Account verified. Log in to continue.": "تم تأكيد الحساب. سجّل الدخول للمتابعة.", "Password changed. Log in with the new one.": "تم تغيير كلمة المرور. سجّل الدخول بالجديدة.",
  "Can't reach Lamma": "تعذر الوصول إلى لمّة", "Try again": "حاول مجدداً",
  // composer / feed
  "What's on your mind, {name}?": "بماذا تفكر يا {name}؟", "Posting…": "جارٍ النشر…", Posted: "تم النشر", "Remove photo": "إزالة الصورة",
  "Your feed is quiet": "الصفحة هادئة", "Add friends or look around Explore to fill it up.": "أضف أصدقاء أو تصفّح الاستكشاف لتمتلئ الصفحة.", "Nothing to explore yet": "لا شيء للاستكشاف بعد",
  "Public posts from everyone show up here.": "المنشورات العامة من الجميع تظهر هنا.", "No saved posts": "لا توجد منشورات محفوظة", "Tap the bookmark on any post to keep it here.": "اضغط على علامة الحفظ في أي منشور ليظهر هنا.",
  "This post doesn't exist or you can't see it.": "هذا المنشور غير موجود أو لا يمكنك رؤيته.", "Back home": "العودة للرئيسية",
  // post
  "Friends only": "الأصدقاء فقط", "Open photo": "فتح الصورة", "Post options": "خيارات المنشور", "This post isn't available anymore.": "هذا المنشور لم يعد متاحاً.", "{c} comments · {s} shares": "{c} تعليق · {s} مشاركة",
  "Save post": "حفظ المنشور", "See who reacted": "عرض من تفاعل", Reactions: "التفاعلات", "No reactions yet.": "لا توجد تفاعلات بعد.", "Share this post": "مشاركة المنشور", "Say something about this…": "اكتب شيئاً عن هذا…",
  "Share now": "شارك الآن", "Shared to your profile": "تمت المشاركة على ملفك", "Edit post": "تعديل المنشور", "Post updated": "تم تحديث المنشور", "Delete this post?": "حذف هذا المنشور؟", "Post deleted": "تم حذف المنشور",
  Love: "أحببته", Haha: "هاهاها", Wow: "واو", Sad: "حزين", Angry: "غاضب",
  // comments
  "Write a comment…": "اكتب تعليقاً…", "Attach photo": "إرفاق صورة", "Send comment": "إرسال التعليق", "Reply to {name}…": "الرد على {name}…", "Edit comment": "تعديل التعليق", "Delete comment": "حذف التعليق",
  "Comment deleted": "تم حذف التعليق", "View {n} replies": "عرض {n} ردود", "View {n} reply": "عرض رد واحد",
  // stories
  "Your story": "قصتك", Yours: "قصتك", "Delete story": "حذف القصة", "Story deleted": "تم حذف القصة", Previous: "السابق", Next: "التالي", "{n} views": "{n} مشاهدة", "Send reply": "إرسال الرد", "Reply sent": "تم إرسال الرد",
  "Create story": "إنشاء قصة", "Type something…": "اكتب شيئاً…", "Background {n}": "الخلفية {n}", "Share story": "مشاركة القصة", "Story shared for 24 hours": "تمت مشاركة القصة لمدة 24 ساعة",
  // friends
  Requests: "الطلبات", "All friends ({n})": "كل الأصدقاء ({n})", Discover: "اكتشف", "{n} mutual friends": "{n} أصدقاء مشتركين", "No pending requests": "لا توجد طلبات معلّقة",
  "When someone adds you, it'll show up here.": "عندما يضيفك أحد سيظهر هنا.", "Sent by you": "أرسلتها أنت", "No friends yet": "لا يوجد أصدقاء بعد", "Try the Discover tab to find people.": "جرّب تبويب اكتشف للعثور على أشخاص.", "You've met everyone": "تعرفت على الجميع",
  "Remove {name} from your friends?": "إزالة {name} من أصدقائك؟", "Remove friend": "إزالة الصديق", "Friend removed": "تمت إزالة الصديق", "Cancel request": "إلغاء الطلب", "Request cancelled": "تم إلغاء الطلب", Accept: "قبول", Decline: "رفض",
  "You're now friends": "أصبحتما صديقين", "Request declined": "تم رفض الطلب", "Add friend": "إضافة صديق", "Request sent": "تم إرسال الطلب",
  // notifications
  "Mark all read": "تعليم الكل كمقروء", "You're all caught up": "لا جديد", "Reactions, comments and friend requests will land here.": "التفاعلات والتعليقات وطلبات الصداقة ستظهر هنا.",
  "sent you a friend request": "أرسل لك طلب صداقة", "accepted your friend request": "قبل طلب صداقتك", "reacted to your content": "تفاعل مع محتواك", "commented on your post": "علّق على منشورك",
  "replied to your comment": "رد على تعليقك", "mentioned you": "ذكرك", "shared your post": "شارك منشورك", "added you to a group": "أضافك إلى مجموعة", "sent a photo": "أرسل صورة",
  // profile
  "Change cover": "تغيير الغلاف", "Change profile photo": "تغيير الصورة الشخصية", "Photo updated": "تم تحديث الصورة", "This profile doesn't exist.": "هذا الملف الشخصي غير موجود.", "{n} friends": "{n} صديق", "{n} posts": "{n} منشور",
  "Edit profile": "تعديل الملف", "More options": "خيارات أخرى", "Block {name}": "حظر {name}", "Block {name}?": "حظر {name}؟", "{name} is blocked": "تم حظر {name}", "Close friend": "صديق مقرّب", Relationship: "العلاقة",
  Son: "ابن", Sister: "أخت", Brother: "أخ", Father: "أب", "You haven't posted yet": "لم تنشر شيئاً بعد", "Share your first moment.": "شارك أول لحظة لك.", "No posts to show": "لا توجد منشورات",
  "Friends-only posts are hidden until you're friends.": "منشورات الأصدقاء مخفية حتى تصبحا صديقين.", "No friends to show": "لا يوجد أصدقاء", "New post": "منشور جديد",
  // messages
  Chats: "المحادثات", "New group": "مجموعة جديدة", "No conversations yet. Open a friend's profile and tap Message, or start a group with +.": "لا توجد محادثات بعد. افتح ملف صديق واضغط رسالة، أو أنشئ مجموعة بزر +.",
  "You: ": "أنت: ", "📷 Photo": "📷 صورة", "Pick a conversation": "اختر محادثة", "Your messages are private and delivered in real time.": "رسائلك خاصة وتصل فوراً.", "Back to chats": "العودة للمحادثات", "{n} members": "{n} أعضاء",
  "Chat options": "خيارات المحادثة", "Group members": "أعضاء المجموعة", "Clear for me": "مسح عندي فقط", "Delete for everyone": "حذف للجميع", "Leave group": "مغادرة المجموعة", "You left the group": "غادرت المجموعة",
  "Say hello 👋": "قل مرحباً 👋", Seen: "تمت المشاهدة", Sent: "تم الإرسال", "{name} is typing": "{name} يكتب", "Send photo": "إرسال صورة", "Write a message…": "اكتب رسالة…", Send: "إرسال",
  "Delete this conversation with {name}?": "حذف المحادثة مع {name}؟", "Delete for both": "حذف للطرفين", "Conversation deleted": "تم حذف المحادثة", "Clear this chat on your side only?": "مسح هذه المحادثة عندك فقط؟", "Chat cleared": "تم مسح المحادثة",
  Group: "مجموعة", "Group photo updated": "تم تحديث صورة المجموعة", "Group name": "اسم المجموعة", Rename: "إعادة تسمية", "Group renamed": "تمت إعادة تسمية المجموعة", Members: "الأعضاء", admin: "مشرف", "Remove {name}": "إزالة {name}",
  "Member removed": "تمت إزالة العضو", "Add friends": "إضافة أصدقاء", "Add some friends first, then you can chat with them together.": "أضف بعض الأصدقاء أولاً لتتحدثوا معاً.", "Create group": "إنشاء مجموعة", "Group created": "تم إنشاء المجموعة",
  "This page hit an unexpected problem. The rest of the app still works.": "حدثت مشكلة غير متوقعة في هذه الصفحة. باقي التطبيق يعمل بشكل طبيعي.",
  "The API address isn't configured. Set VITE_API_URL to your backend URL and redeploy.": "عنوان الـ API غير مضبوط. ضع رابط الباك إند في VITE_API_URL ثم أعد النشر.",
  "↩ Story: {text}": "↩ رد على القصة: {text}",
  // stories / notifications / reels
  "Add some friends first.": "أضف بعض الأصدقاء أولاً.", All: "الكل", "Be the first to share a reel.": "كن أول من يشارك ريلز.", "Change video": "تغيير الفيديو", "Choose a video": "اختر فيديو",
  Comments: "التعليقات", Create: "إنشاء", "Create reel": "إنشاء ريلز", "Delete all notifications": "حذف كل الإشعارات", "Delete all notifications?": "حذف كل الإشعارات؟",
  "Delete read notifications": "حذف الإشعارات المقروءة", "Delete read notifications?": "حذف الإشعارات المقروءة؟", "Delete reel": "حذف الريل", "Delete this notification": "حذف هذا الإشعار", "Delete this reel?": "حذف هذا الريل؟",
  "Disappears after 24 hours": "يختفي بعد 24 ساعة", Earlier: "الأقدم", "Expires in {time}": "ينتهي خلال {time}", "Link copied": "تم نسخ الرابط", "Mark as read": "تعليم كمقروء", "Mark as unread": "تعليم كغير مقروء",
  Mute: "كتم الصوت", Unmute: "تشغيل الصوت", New: "جديدة", "Next reel": "الريل التالي", "Previous reel": "الريل السابق", "No comments yet. Start the conversation.": "لا توجد تعليقات بعد. ابدأ الحوار.",
  "No one has seen this story yet.": "لم يشاهد أحد هذه القصة بعد.", "No reels yet": "لا توجد ريلز بعد", "No reels yet. Be the first to share one!": "لا توجد ريلز بعد. كن أول من يشارك ريلز!", "No unread notifications": "لا توجد إشعارات غير مقروءة",
  "Notification options": "خيارات الإشعار", Play: "تشغيل", "React to story": "التفاعل مع القصة", "Reel deleted": "تم حذف الريل", Reels: "ريلز", "Reels can be up to {s} seconds": "مدة الريلز حتى {s} ثانية",
  "See all": "عرض الكل", "See more comments": "عرض المزيد من التعليقات", "See previous notifications": "عرض الإشعارات السابقة", Seek: "التقدم في الفيديو", "Seen by": "شاهده", "Share reel": "مشاركة الريل",
  "The video must be smaller than {n} MB": "يجب أن يكون حجم الفيديو أقل من {n} ميجابايت", "This video can't be played": "تعذر تشغيل هذا الفيديو", Unread: "غير مقروءة", "Up to {s} seconds and {n} MB": "حتى {s} ثانية و{n} ميجابايت",
  "Uploading…": "جارٍ الرفع…", "Who can see your story": "من يمكنه رؤية قصتك", "Write a caption…": "اكتب وصفاً…", "Your reel is live": "تم نشر الريل", "and 1 other": "وشخص آخر", "and {n} others": "و{n} آخرين",
  "Close friends": "الأصدقاء المقرّبون", "Specific friends": "أصدقاء محددون", "All your friends can see it": "كل أصدقائك يمكنهم رؤيتها", "Only people on your close friends list": "فقط من في قائمة المقرّبين", "Only the friends you choose": "فقط الأصدقاء الذين تختارهم",
  "reacted to your comment": "تفاعل مع تعليقك", "reacted to your post": "تفاعل مع منشورك", "reacted to your story": "تفاعل مع قصتك", "reacted to your reel": "تفاعل مع الريل الخاص بك", "commented on your reel": "علّق على الريل الخاص بك", "replied to your story": "رد على قصتك",
  // message edit / delete
  "Message options": "خيارات الرسالة", "Edit message": "تعديل الرسالة", "Delete message": "حذف الرسالة", "Delete for me": "حذف عندي فقط", "Delete this message?": "حذف هذه الرسالة؟",
  "Message deleted": "تم حذف الرسالة", "This message was deleted": "تم حذف هذه الرسالة", edited: "معدّلة", "Delete conversation": "حذف المحادثة",
  "message not found": "الرسالة غير موجودة", "photo messages can't be edited": "لا يمكن تعديل رسالة صورة", "you can only delete your own messages for everyone": "يمكنك حذف رسائلك فقط للجميع",
  // settings
  "Save changes": "حفظ التغييرات", "Profile saved": "تم حفظ الملف", Bio: "نبذة", "Current password": "كلمة المرور الحالية", "Password changed": "تم تغيير كلمة المرور", "Blocked people": "الأشخاص المحظورون",
  "You haven't blocked anyone.": "لم تحظر أحداً.", Unblocked: "تم إلغاء الحظر", Preferences: "التفضيلات", "Desktop notifications": "إشعارات المتصفح", "Blocked in your browser settings": "محظورة من إعدادات المتصفح",
  "Shown when this tab is in the background": "تظهر عندما تكون هذه الصفحة في الخلفية",
  // server / network messages
  "Can't reach the server. Check that the backend is running.": "تعذر الوصول إلى السيرفر. تأكد أن الباك إند يعمل.", "Something went wrong": "حدث خطأ ما", "invalid email or password": "البريد أو كلمة المرور غير صحيحة",
  "invalid otp": "الرمز غير صحيح", "expired otp": "انتهت صلاحية الرمز", "too many wrong attempts, request a new code": "محاولات خاطئة كثيرة، اطلب رمزاً جديداً", "too many attempts, try again later": "محاولات كثيرة، حاول لاحقاً",
  "validation error": "بيانات غير صالحة", "user not found": "المستخدم غير موجود", "Post not found": "المنشور غير موجود", "you can't message this user": "لا يمكنك مراسلة هذا المستخدم", "current password is wrong": "كلمة المرور الحالية خاطئة",
  "Email already exists": "البريد الإلكتروني مسجّل بالفعل", "session expired, login again": "انتهت الجلسة، سجّل الدخول مجدداً", "Server Error": "خطأ في السيرفر",
};

// رسائل الباك إند (بتتقارن بعد lowercase)
const serverAr: Record<string, string> = {
  "add a photo or some text": "أضف صورة أو نصاً", "admins only": "للمشرفين فقط", "chat not found or you are not a member": "المحادثة غير موجودة أو لست عضواً فيها",
  "comment is empty": "التعليق فارغ", "comment not found": "التعليق غير موجود", "content or attachments must be provided": "اكتب نصاً أو أضف صورة",
  "friends-only posts can't be shared": "لا يمكن مشاركة منشورات الأصدقاء فقط", "image is required": "الصورة مطلوبة", "picture is required": "الصورة مطلوبة",
  "invalid or expired token": "الجلسة غير صالحة أو منتهية", "token is required": "يجب تسجيل الدخول أولاً", "not a group": "هذه ليست مجموعة", "notification not found": "الإشعار غير موجود",
  "only jpg, png, webp and gif images are allowed": "يُسمح بملفات الصور فقط", "reply belongs to another post": "هذا الرد يخص منشوراً آخر", "story not found": "القصة غير موجودة",
  "user already exists": "المستخدم موجود بالفعل", "user not found, please signup": "المستخدم غير موجود، أنشئ حساباً أولاً", "you are not allowed to delete this comment": "غير مسموح لك بحذف هذا التعليق",
  "you are not friends": "أنتما لستما صديقين", "you can only add your friends": "يمكنك إضافة أصدقائك فقط", "you can't block yourself": "لا يمكنك حظر نفسك", "you can't chat with yourself": "لا يمكنك مراسلة نفسك",
  "file not found": "الملف غير موجود", "request already exists": "الطلب موجود بالفعل", "request not found": "الطلب غير موجود", "you are not allowed to accept request": "غير مسموح لك بقبول هذا الطلب",
  "not allowed to send request to yourself": "لا يمكنك إرسال طلب لنفسك", "request not found or you are not allowed to decline this request": "الطلب غير موجود أو غير مسموح لك برفضه",
  "you are already friends": "أنتما أصدقاء بالفعل", "you are not allowed to remove yourself": "لا يمكنك إزالة نفسك", "email is required": "البريد الإلكتروني مطلوب", "invalid gender": "النوع غير صالح",
  "username is required": "الاسم مطلوب", "password needs 8+ characters with upper, lower, number and one of @#$%!?&": "كلمة المرور تحتاج 8 أحرف أو أكثر مع حرف كبير وصغير ورقم ورمز",
  "enter a valid egyptian mobile number": "أدخل رقم موبايل مصري صحيح", "invalid email address": "البريد الإلكتروني غير صالح", "email already exists": "البريد الإلكتروني مسجّل بالفعل",
  "choose at least one friend who can see this story": "اختر صديقاً واحداً على الأقل ليشاهد القصة", "you have no close friends yet": "ليس لديك أصدقاء مقرّبون بعد، أضفهم من ملفاتهم الشخصية",
  "you can't react to your own story": "لا يمكنك التفاعل مع قصتك", "video is required": "الفيديو مطلوب", "only mp4, webm and mov videos are allowed": "يُسمح بملفات الفيديو فقط",
  "reel not found": "الريل غير موجود", "nothing to delete": "لا يوجد شيء للحذف",
  "file too large": "حجم الملف كبير جداً", "too many files": "عدد الملفات كبير", "unexpected field": "ملف غير متوقع",
};
const serverRules: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^too small: expected string to have >=(\d+) characters?$/i, (m) => `قصير جداً: الحد الأدنى ${m[1]} أحرف`],
  [/^too big: expected string to have <=(\d+) characters?$/i, (m) => `طويل جداً: الحد الأقصى ${m[1]} حرفاً`],
  [/^invalid input: expected \w+, received undefined$/i, () => "هذا الحقل مطلوب"],
  [/^invalid (input|option|string|format|value)\b.*/i, () => "قيمة غير صالحة"],
  [/^[\w ]+ not found$/i, () => "غير موجود"],
];
const HINDI = "٠١٢٣٤٥٦٧٨٩";
const toHindi = (s: string) => s.replace(/\d/g, (d) => HINDI[+d]!);
export const toLatinDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(HINDI.indexOf(d))).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
const hasLatin = (s: string) => /[A-Za-z]/.test(s);

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** رقم بالأرقام المناسبة للغة (٠١٢ في العربي) */
  n: (v: number | string) => string;
  /** ترجمة رسالة خطأ جاية من السيرفر */
  tErr: (message: string) => string;
}
const Ctx = createContext<I18n>(null!);
export const useI18n = () => useContext(Ctx);

const detect = (): Lang => (localStorage.getItem("lamma.lang") as Lang) || (navigator.language.toLowerCase().startsWith("ar") ? "ar" : "en");

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(detect);
  useEffect(() => {
    localStorage.setItem("lamma.lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = "Lamma";
  }, [lang]);
  const value = useMemo<I18n>(() => {
    const n = (v: number | string) => (lang === "ar" ? toHindi(String(v)) : String(v));
    return {
      lang, setLang, n,
      // الأرقام في القالب بتتحول للعربي، والمتغيرات الرقمية كمان. النصوص (أسماء/إيميلات) بتفضل زي ما هي ومعزولة
      t: (key, vars) => {
        const tpl = lang === "ar" ? toHindi(ar[key] ?? key) : key;
        return tpl.replace(/\{(\w+)\}/g, (_, k) => {
          const raw = vars?.[k];
          if (raw === undefined) return `{${k}}`;
          if (lang !== "ar") return String(raw);
          return typeof raw === "number" ? toHindi(String(raw)) : `\u2068${raw}\u2069`;
        });
      },
      tErr: (message) => {
        if (lang !== "ar") return message;
        const lower = message.toLowerCase();
        const hit = ar[message] ?? serverAr[lower];
        if (hit) return toHindi(hit);
        for (const [re, fn] of serverRules) { const m = message.match(re); if (m) return fn(m); }
        return hasLatin(message) ? "حدث خطأ ما" : message; // مفيش حرف إنجليزي يظهر في العربي
      },
    };
  }, [lang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
