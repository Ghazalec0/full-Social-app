import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Clock, UserCheck, UserPlus, X } from "lucide-react";
import { api } from "../lib/api";
import { User } from "../lib/types";
import { useAuth } from "../context/AuthContext";
import { useLive } from "../context/LiveContext";
import { Confirm } from "./ui";
import { invalidateSuggestions } from "../lib/suggestions";
import { useI18n } from "../lib/i18n";

export function FriendButton({ user, onChange }: { user: User; onChange?: () => void }) {
  const { reload } = useAuth();
  const { run, refresh } = useLive();
  const { t } = useI18n();
  const [state, setState] = useState({ relation: user.relation, requestId: user.requestId });
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => setState({ relation: user.relation, requestId: user.requestId }), [user._id, user.relation, user.requestId]);

  const act = async (call: () => Promise<unknown>, relation: User["relation"], done: string) => {
    setBusy(true);
    const ok = await run(async () => {
      await call();
      // الـ API بيرجع 204 فبنجيب الـ requestId من القائمة
      const requestId = relation === "sent" ? (await api("/request")).outgoing.find((r: any) => r.receiver._id === user._id)?._id : undefined;
      setState({ relation, requestId });
    }, done);
    setBusy(false);
    if (ok) { invalidateSuggestions(); reload(); refresh(); onChange?.(); }
  };

  const button = (cls: string, icon: React.ReactNode, label: string, onClick: () => void) => (
    <motion.button whileTap={{ scale: 0.92 }} className={`btn sm ${cls}`} disabled={busy} onClick={onClick}>{icon}{label}</motion.button>
  );

  if (state.relation === "self") return null;
  if (state.relation === "friends")
    return (
      <>
        {button("ghost", <UserCheck size={16} />, t("Friends"), () => setConfirm(true))}
        <Confirm open={confirm} title={t("Remove {name} from your friends?", { name: user.userName })} action={t("Remove friend")} onClose={() => setConfirm(false)}
          onConfirm={() => act(() => api(`/request/remove/${user._id}`, "DELETE"), "none", t("Friend removed"))} />
      </>
    );
  if (state.relation === "sent")
    return button("ghost", <Clock size={16} />, t("Cancel request"), () => act(() => api(`/request/decline/${state.requestId}`, "DELETE"), "none", t("Request cancelled")));
  if (state.relation === "received")
    return (
      <div className="row">
        {button("", <Check size={16} />, t("Accept"), () => act(() => api(`/request/accept/${state.requestId}`, "POST"), "friends", t("You're now friends")))}
        {button("ghost", <X size={16} />, t("Decline"), () => act(() => api(`/request/decline/${state.requestId}`, "DELETE"), "none", t("Request declined")))}
      </div>
    );
  return button("", <UserPlus size={16} />, t("Add friend"), () => act(() => api(`/request/${user._id}`, "POST"), "sent", t("Request sent")));
}
