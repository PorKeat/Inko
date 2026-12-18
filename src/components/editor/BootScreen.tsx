import { InkoMark, InkoWordmark } from "@/components/brand/InkoLogo";

export default function BootScreen({ label = "Opening your canvas…" }: { label?: string }) {
  return (
    <div className="inko-boot" role="status" aria-live="polite">
      <div className="inko-boot__card">
        <InkoMark size={70} title="Inko" />
        <div className="inko-boot__word">
          <InkoWordmark />
        </div>
        <p className="inko-boot__copy">{label}</p>
        <div className="inko-boot__bar" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
