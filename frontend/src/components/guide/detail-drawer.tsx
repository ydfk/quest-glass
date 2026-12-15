import { ExternalLink } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";

export interface GuideDetailData {
  title: string;
  subtitle?: string;
  text?: string;
  fields?: Array<{ label: string; value: string }>;
  links?: Array<{ label: string; url: string }>;
  check?: {
    checked: boolean;
    label: string;
    onToggle: (checked: boolean) => void;
  };
}

interface GuideDetailDialogProps {
  detail: GuideDetailData | null;
  onClose: () => void;
}

export function GuideDetailDialog({ detail, onClose }: GuideDetailDialogProps) {
  return (
    <Dialog open={Boolean(detail)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="glass-panel max-h-[85vh] overflow-y-auto border-white/15 bg-slate-950/90 text-slate-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl text-white">{detail?.title}</DialogTitle>
          {detail?.subtitle && (
            <DialogDescription className="text-slate-400">{detail.subtitle}</DialogDescription>
          )}
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {detail?.text && <p className="leading-relaxed text-slate-200 whitespace-pre-line">{detail.text}</p>}

          {detail?.fields && detail.fields.length > 0 && (
            <dl className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4">
              {detail.fields.map((f, i) => (
                <div key={i} className="space-y-0.5">
                  <dt className="text-xs font-semibold text-slate-400">{f.label}</dt>
                  <dd className="text-slate-100 leading-relaxed">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {detail?.check && (
            <label className="glass-subtle flex cursor-pointer items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white">
              <Checkbox
                checked={detail.check.checked}
                onCheckedChange={(v) => detail.check?.onToggle(Boolean(v))}
              />
              <span>{detail.check.label}</span>
            </label>
          )}

          {detail?.links && detail.links.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {detail.links.map((link, idx) => (
                <a
                  key={idx}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs text-sky-300 transition hover:bg-white/15"
                >
                  <span>{link.label}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
