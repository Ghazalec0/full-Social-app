import { Component, ReactNode } from "react";
import { useI18n } from "../lib/i18n";

function Fallback({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="card empty" role="alert">
      <h3>{t("Something went wrong")}</h3>
      <p className="muted">{t("This page hit an unexpected problem. The rest of the app still works.")}</p>
      <div className="row">
        <button className="btn sm" onClick={onRetry}>{t("Try again")}</button>
        <a className="btn sm ghost" href="/">{t("Back home")}</a>
      </div>
    </div>
  );
}

// أي خطأ في الرسم بيظهر كارت بدل ما الصفحة كلها تفضى. resetKey (مسار الصفحة) بيصفّر الخطأ لما تنتقل لصفحة تانية
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("UI error:", error); }
  componentDidUpdate(prev: { resetKey?: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() { return this.state.failed ? <Fallback onRetry={() => this.setState({ failed: false })} /> : this.props.children; }
}
