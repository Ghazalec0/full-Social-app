import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, CheckCheck, Image as ImageIcon, LogOut, MoreVertical, Pencil, Plus, Send, Trash2, UserPlus, Users, X } from "lucide-react";
import { api, form, media } from "../lib/api";
import { ago, clock } from "../lib/format";
import { Chat, Message, User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive, useSocketEvent } from "../context/LiveContext";
import { Avatar, Confirm, Empty, Menu, Modal } from "../components/ui";
import { useI18n } from "../lib/i18n";

const titleOf = (c: Chat, me: string) => (c.chatType === "group" ? c.group! : c.participants.find((p) => p._id !== me)?.userName ?? "Chat");
const peerOf = (c: Chat, me: string) => c.participants.find((p) => p._id !== me);

function GroupAvatar({ chat, size = 48 }: { chat: Chat; size?: number }) {
  if (chat.group_image) return <Avatar user={{ userName: chat.group }} src={chat.group_image} size={size} link={false} />;
  return <span className="avatar group" style={{ width: size, height: size }}><Users size={size * 0.45} /></span>;
}

export function Messages() {
  const { userId, groupId } = useParams();
  const { me } = useAuth();
  const { refresh, online } = useLive();
  const { t, lang, n } = useI18n();
  const nav = useNavigate();
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [newGroup, setNewGroup] = useState(false);
  const load = () => api<Chat[]>("/chat").then(setChats).catch(() => setChats([]));
  useEffect(() => { load(); }, [userId, groupId]);
  useSocketEvent("newMessage", () => setTimeout(load, 250));
  useSocketEvent("chatUpdated", load);
  useSocketEvent("messageUpdated", () => setTimeout(load, 250));
  useSocketEvent("messageDeleted", () => setTimeout(load, 250));
  useSocketEvent("chatDeleted", (e: { chatId: string }) => { load(); if (chats?.find((c) => c._id === e.chatId)) nav("/messages"); });
  const active = userId || groupId;

  return (
    <div className={`messenger ${active ? "open" : ""}`}>
      <aside className="card convo-list">
        <header className="row between"><h2>{t("Chats")}</h2><button className="icon" aria-label={t("New group")} onClick={() => setNewGroup(true)}><Plus size={20} /></button></header>
        {!chats && <div className="skeleton line" />}
        {chats?.length === 0 && <p className="muted pad">{t("No conversations yet. Open a friend's profile and tap Message, or start a group with +.")}</p>}
        {chats?.filter((c) => c.participants?.length).map((c, i) => {
          const peer = peerOf(c, me!._id);
          const href = c.chatType === "group" ? `/messages/g/${c._id}` : `/messages/u/${peer?._id}`;
          const on = c._id === groupId || peer?._id === userId;
          return (
            <motion.div key={c._id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }}>
              <Link to={href} className={`convo ${on ? "on" : ""}`}>
                {c.chatType === "group" ? <GroupAvatar chat={c} /> : <Avatar user={peer} size={48} link={false} />}
                <div className="grow">
                  <b>{titleOf(c, me!._id)}</b>
                  <small className={`block ${c.unread ? "strong" : "muted"}`}>{c.lastMessage ? `${c.lastMessage.sender._id === me!._id ? t("You: ") : ""}${c.lastMessage.deleted ? t("This message was deleted") : c.lastMessage.content || t("📷 Photo")}` : t("New group")}</small>
                </div>
                <div className="end-col">{c.lastMessage && <small className="muted">{ago(c.lastMessage.createdAt, lang)}</small>}{!!c.unread && <b className="badge static">{n(c.unread)}</b>}</div>
              </Link>
            </motion.div>
          );
        })}
      </aside>
      <section className="card thread">
        {active ? <Thread key={active} userId={userId} groupId={groupId} onChanged={() => { load(); refresh(); }} /> : <Empty title={t("Pick a conversation")}><p className="muted">{t("Your messages are private and delivered in real time.")}</p></Empty>}
      </section>
      <NewGroup open={newGroup} onClose={() => setNewGroup(false)} onCreated={(id) => { setNewGroup(false); nav(`/messages/g/${id}`); load(); }} />
      <span hidden>{online.size}</span>
    </div>
  );
}

function Thread({ userId, groupId, onChanged }: { userId?: string; groupId?: string; onChanged: () => void }) {
  const { me, friends } = useAuth();
  const { socket, online, run } = useLive();
  const { t, lang, tErr } = useI18n();
  const nav = useNavigate();
  const [chat, setChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [modal, setModal] = useState<"" | "delete" | "clear" | "manage">("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [msgDelete, setMsgDelete] = useState<Message | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<number | undefined>(undefined);
  const file = useRef<HTMLInputElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    api<{ chat: Chat; messages: Message[] }>(groupId ? `/chat/group/${groupId}` : `/chat/${userId}`)
      .then((r) => { setChat({ ...r.chat, participants: r.chat.participants.filter(Boolean), admin: r.chat.admin?.filter(Boolean) }); setMessages(r.messages.filter((m) => m?.sender)); api(`/chat/read/${r.chat._id}`, "PATCH").then(onChanged); })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages.length, typing]);

  const mine = (m: Message) => m.sender._id === me!._id;
  useSocketEvent("newMessage", (m: Message & { chat: string }) => {
    if (m.chat !== chat?._id) return;
    setMessages((l) => (l.some((x) => x._id === m._id) ? l : [...l, m]));
    if (!mine(m)) { setSeen(false); setTyping(null); api(`/chat/read/${chat._id}`, "PATCH").then(onChanged); }
  });
  useSocketEvent("typing", (e: { from: string; sender: User; isTyping: boolean; groupId: string | null }) => {
    if (groupId ? e.groupId === groupId : e.from === userId) setTyping(e.isTyping ? e.sender : null);
  });
  useSocketEvent("messageUpdated", (m: Message) => { if (m.chat === chat?._id) setMessages((l) => l.map((x) => (x._id === m._id ? { ...x, ...m } : x))); });
  useSocketEvent("messageDeleted", (e: { _id: string; chat: string }) => { if (e.chat === chat?._id) setMessages((l) => l.map((x) => (x._id === e._id ? { ...x, deleted: true, content: "", attachment: undefined } : x))); });
  useSocketEvent("messagesRead", (e: { chatId: string; userId: string }) => { if (e.chatId === chat?._id && e.userId !== me!._id) setSeen(true); });
  useSocketEvent("chatUpdated", (e: { chatId: string }) => { if (e.chatId === chat?._id) api<any>(groupId ? `/chat/group/${groupId}` : `/chat/${userId}`).then((r) => setChat({ ...r.chat, participants: r.chat.participants.filter(Boolean), admin: r.chat.admin?.filter(Boolean) })).catch(() => nav("/messages")); });

  const saveEdit = async () => {
    const text = editing?.text.trim();
    if (!editing || !text) return;
    const ok = await run(async () => {
      const updated = await api<Message>(`/chat/message/${editing.id}`, "PATCH", { content: text });
      setMessages((l) => l.map((x) => (x._id === editing.id ? { ...x, ...updated } : x)));
    });
    if (ok) { setEditing(null); onChanged(); }
  };
  const removeMessage = async (scope: "me" | "everyone") => {
    const m = msgDelete!;
    setMsgDelete(null);
    const ok = await run(() => api(`/chat/message/${m._id}?scope=${scope}`, "DELETE"), t("Message deleted"));
    if (!ok) return;
    setMessages((l) => (scope === "me" ? l.filter((x) => x._id !== m._id) : l.map((x) => (x._id === m._id ? { ...x, deleted: true, content: "", attachment: undefined } : x))));
    onChanged();
  };

  const send = () => {
    const content = text.trim();
    if (!content) return;
    setText("");
    socket?.emit(groupId ? "sendGroupMessage" : "sendMessage", groupId ? { groupId, content } : { sendTo: userId, content }, (r: any) => r && !r.success && setError(r.message));
    socket?.emit("typing", { sendTo: userId, groupId, isTyping: false });
  };
  const onType = (v: string) => {
    setText(v);
    socket?.emit("typing", { sendTo: userId, groupId, isTyping: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => socket?.emit("typing", { sendTo: userId, groupId, isTyping: false }), 1800);
  };

  if (error) return <Empty title={tErr(error)}><Link to="/messages" className="btn sm">{t("Back to chats")}</Link></Empty>;
  if (!chat) return <div className="skeleton fill" />;
  const peer = peerOf(chat, me!._id);
  const isAdmin = chat.admin?.some((a) => a._id === me!._id);
  const last = [...messages].reverse().find(mine);
  const read = !!last && (seen || (last.readBy?.length ?? 0) > 0);

  return (
    <>
      <header className="thread-head">
        <Link to="/messages" className="icon back-btn" aria-label={t("Back to chats")}><ArrowLeft size={20} className="flip" /></Link>
        {groupId ? <GroupAvatar chat={chat} size={42} /> : <Avatar user={peer} size={42} />}
        <div className="grow">
          <b>{titleOf(chat, me!._id)}</b>
          <small className="muted block">{groupId ? t("{n} members", { n: chat.participants.length }) : online.has(userId!) ? <span className="live">● {t("Online")}</span> : t("Offline")}</small>
        </div>
        <Menu icon={<MoreVertical size={20} />} label={t("Chat options")}>
          {groupId && <button onClick={() => setModal("manage")}><Users size={15} />{t("Group members")}</button>}
          <button onClick={() => setModal("clear")}><X size={15} />{t("Clear for me")}</button>
          {groupId ? <button className="danger" onClick={() => run(() => api(`/chat/group/${groupId}/members/${me!._id}`, "DELETE"), t("You left the group")).then((ok) => { if (ok) { onChanged(); nav("/messages"); } })}><LogOut size={15} />{t("Leave group")}</button>
            : <button className="danger" onClick={() => setModal("delete")}><Trash2 size={15} />{t("Delete conversation")}</button>}
        </Menu>
      </header>
      <div className="messages">
        {!messages.length && <p className="muted center">{t("Say hello 👋")}</p>}
        <AnimatePresence initial={false}>
          {messages.map((m, i) => {
            const own = mine(m);
            const showName = groupId && !own && messages[i - 1]?.sender._id !== m.sender._id;
            return (
              <motion.div key={m._id} layout="position" className={`msg ${own ? "own" : ""}`} initial={{ opacity: 0, y: 14, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 28 }}>
                {!own && groupId && <Avatar user={m.sender} size={28} />}
                {m.deleted ? (
                  <div className="b gone"><p>{t("This message was deleted")}</p></div>
                ) : (
                  <>
                    <div className="b">
                      {showName && <small className="who">{m.sender.userName}</small>}
                      {m.attachment && <img src={media(m.attachment)} alt="" onLoad={() => end.current?.scrollIntoView()} />}
                      {editing?.id === m._id ? (
                        <div className="edit-box">
                          <input autoFocus dir="auto" maxLength={2000} value={editing.text} onChange={(e) => setEditing({ id: m._id, text: e.target.value })}
                            onKeyDown={(e) => (e.key === "Enter" ? saveEdit() : e.key === "Escape" ? setEditing(null) : null)} aria-label={t("Edit message")} />
                          <div className="row end"><button className="btn sm ghost" onClick={() => setEditing(null)}>{t("Cancel")}</button><button className="btn sm" disabled={!editing.text.trim()} onClick={saveEdit}>{t("Save")}</button></div>
                        </div>
                      ) : (
                        m.content && <p>{m.content}</p>
                      )}
                      <time>{m.edited && <span>{t("edited")} · </span>}{clock(m.createdAt, lang)}</time>
                    </div>
                    {editing?.id !== m._id && (
                      <span className="msg-actions" onClickCapture={(e) => {
                        const box = e.currentTarget.closest(".messages")!.getBoundingClientRect();
                        const btn = e.currentTarget.getBoundingClientRect();
                        e.currentTarget.dataset.dir = btn.top - box.top < 150 ? "down" : "up";
                        // القايمة عرضها ~190px: لو مفيش مكان ناحية اليمين نفتحها ناحية الشمال والعكس
                        e.currentTarget.dataset.side = box.right - btn.left >= 200 ? "left" : "right";
                      }}>
                        <Menu icon={<MoreVertical size={16} />} label={t("Message options")}>
                          {own && m.content && <button onClick={() => setEditing({ id: m._id, text: m.content! })}><Pencil size={15} />{t("Edit message")}</button>}
                          <button className="danger" onClick={() => setMsgDelete(m)}><Trash2 size={15} />{t("Delete message")}</button>
                        </Menu>
                      </span>
                    )}
                  </>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {last && !groupId && <div className="receipt">{read ? <><CheckCheck size={14} />{t("Seen")}</> : <><Check size={14} />{t("Sent")}</>}</div>}
        <AnimatePresence>{typing && <motion.div className="msg" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><div className="b typing"><i /><i /><i /></div><small className="muted">{t("{name} is typing", { name: typing.userName })}</small></motion.div>}</AnimatePresence>
        <div ref={end} />
      </div>
      <footer className="composer-bar">
        <button className="icon" aria-label={t("Send photo")} onClick={() => file.current?.click()}><ImageIcon size={21} /></button>
        <input ref={file} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) await run(() => api(`/chat/${chat._id}/image`, "POST", form({ image: f }))); }} />
        <input dir="auto" value={text} onChange={(e) => onType(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()} placeholder={t("Write a message…")} maxLength={2000} aria-label={t("Message")} />
        <motion.button whileTap={{ scale: 0.85 }} className="send" aria-label={t("Send")} disabled={!text.trim()} onClick={send}><Send size={19} /></motion.button>
      </footer>
      <Confirm open={modal === "delete"} title={t("Delete this conversation with {name}?", { name: peer?.userName ?? "" })} action={t("Delete for both")} onClose={() => setModal("")} onConfirm={() => run(() => api(`/chat/${userId}`, "DELETE"), t("Conversation deleted")).then(() => { onChanged(); nav("/messages"); })} />
      <Confirm open={modal === "clear"} title={t("Clear this chat on your side only?")} action={t("Clear")} onClose={() => setModal("")} onConfirm={() => run(() => api(`/chat/clear/${chat._id}`, "PATCH"), t("Chat cleared")).then(() => { setMessages([]); onChanged(); })} />
      <Modal open={!!msgDelete} title={t("Delete this message?")} onClose={() => setMsgDelete(null)}>
        <div className="stack-btns">
          {msgDelete && mine(msgDelete) && <button className="btn danger block" onClick={() => removeMessage("everyone")}><Trash2 size={16} />{t("Delete for everyone")}</button>}
          <button className="btn ghost block" onClick={() => removeMessage("me")}>{t("Delete for me")}</button>
          <button className="btn ghost block" onClick={() => setMsgDelete(null)}>{t("Cancel")}</button>
        </div>
      </Modal>
      {groupId && <Manage open={modal === "manage"} chat={chat} admin={!!isAdmin} friends={friends} onClose={() => setModal("")} />}
    </>
  );
}

function Manage({ open, chat, admin, friends, onClose }: { open: boolean; chat: Chat; admin: boolean; friends: User[]; onClose: () => void }) {
  const { me } = useAuth();
  const { run } = useLive();
  const { t } = useI18n();
  const [name, setName] = useState(chat.group ?? "");
  const img = useRef<HTMLInputElement>(null);
  const addable = friends.filter((f) => !chat.participants.some((p) => p._id === f._id));
  return (
    <Modal open={open} title={t("Group")} onClose={onClose}>
      {admin && (
        <div className="row">
          <button className="btn ghost sm" onClick={() => img.current?.click()}>{t("Photo")}</button>
          <input ref={img} hidden type="file" accept="image/*" onChange={(e) => e.target.files?.[0] && run(() => api(`/chat/group/${chat._id}`, "PATCH", form({ image: e.target.files![0] })), t("Group photo updated"))} />
          <input className="grow" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label={t("Group name")} />
          <button className="btn sm" disabled={name.trim().length < 2 || name === chat.group} onClick={() => run(() => api(`/chat/group/${chat._id}`, "PATCH", form({ group: name.trim() })), t("Group renamed"))}>{t("Rename")}</button>
        </div>
      )}
      <h4>{t("Members")}</h4>
      {chat.participants.map((p) => (
        <div key={p._id} className="user-row"><Avatar user={p} size={36} /><span className="grow">{p.userName}{chat.admin?.some((a) => a._id === p._id) && <small className="pill">{t("admin")}</small>}</span>
          {admin && p._id !== me!._id && <button className="icon danger" aria-label={t("Remove {name}", { name: p.userName })} onClick={() => run(() => api(`/chat/group/${chat._id}/members/${p._id}`, "DELETE"), t("Member removed"))}><X size={16} /></button>}
        </div>
      ))}
      {admin && !!addable.length && <><h4>{t("Add friends")}</h4>{addable.map((f) => (
        <div key={f._id} className="user-row"><Avatar user={f} size={36} link={false} /><span className="grow">{f.userName}</span><button className="btn sm ghost" onClick={() => run(() => api(`/chat/group/${chat._id}/members`, "POST", { participants: [f._id] }), t("Added"))}><UserPlus size={15} />{t("Add")}</button></div>
      ))}</>}
    </Modal>
  );
}

function NewGroup({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { friends } = useAuth();
  const { run } = useLive();
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  return (
    <Modal open={open} title={t("New group")} onClose={onClose}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Group name")} maxLength={40} aria-label={t("Group name")} />
      <div className="pick-list">
        {!friends.length && <p className="muted">{t("Add some friends first, then you can chat with them together.")}</p>}
        {friends.map((f) => (
          <label key={f._id} className="user-row"><input type="checkbox" checked={picked.includes(f._id)} onChange={() => toggle(f._id)} /><Avatar user={f} size={34} link={false} /><span>{f.userName}</span></label>
        ))}
      </div>
      <div className="row end"><button className="btn" disabled={name.trim().length < 2 || !picked.length} onClick={async () => {
        let id = "";
        if (await run(async () => { id = (await api<Chat>("/chat/group", "POST", { group: name.trim(), participants: picked }))._id; }, t("Group created"))) { onCreated(id); setName(""); setPicked([]); }
      }}>{t("Create group")}</button></div>
    </Modal>
  );
}
