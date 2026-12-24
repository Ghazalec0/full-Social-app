import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { loadSuggestions } from "../lib/suggestions";
import { User } from "../lib/types";
import { useI18n } from "../lib/i18n";
import { Avatar } from "./ui";
import { FriendButton } from "./FriendButton";

// inline = شريط أفقي جوه الصفحة (الإكسبلور والرئيسية)، غير كده قايمة في السايد بار
export function Suggestions({ inline = false, className = "" }: { inline?: boolean; className?: string }) {
  const { t } = useI18n();
  const [list, setList] = useState<User[] | null>(null);
  useEffect(() => { loadSuggestions().then(setList); }, []);
  if (list && !list.length) return null;

  if (inline)
    return (
      <section className={`card pad sug-inline ${className}`} aria-label={t("People you may know")}>
        <h3>{t("People you may know")}</h3>
        <div className="sug-row">
          {list === null && [1, 2, 3].map((i) => <div key={i} className="sug-card skeleton" />)}
          {list?.map((u) => (
            <div key={u._id} className="sug-card">
              <Avatar user={u} size={72} />
              <Link to={`/u/${u._id}`} className="name">{u.userName}</Link>
              <small className="muted">{u.mutual ? t("{n} mutual", { n: u.mutual }) : "\u00a0"}</small>
              <FriendButton user={u} />
            </div>
          ))}
        </div>
      </section>
    );

  if (!list) return null;
  return (
    <section className={`card pad ${className}`}>
      <h3>{t("People you may know")}</h3>
      {list.slice(0, 5).map((u) => (
        <div key={u._id} className="user-row">
          <Avatar user={u} size={42} />
          <div className="grow"><b>{u.userName}</b>{!!u.mutual && <small className="muted block">{t("{n} mutual", { n: u.mutual })}</small>}</div>
          <FriendButton user={u} />
        </div>
      ))}
    </section>
  );
}
