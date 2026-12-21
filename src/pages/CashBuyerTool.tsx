import { useEffect, useState } from "react";
import { Copy, Download, ExternalLink, Share2 } from "lucide-react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { formsApi } from "@/lib/formsApi";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { btnDark, btnLight, Card, PageHead } from "@/components/hub/mm";

const url = (path: string) => new URL(path, window.location.origin).href;
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("Select and copy the link manually.");
  }
}
export function CashBuyerTool() {
  const { data, error, reload } = useApiData("forms:cash-pages", formsApi.cashPages);
  const mine = data?.items.find((item) => item.mine);
  const link = mine && url(mine.path);
  const [qr, setQr] = useState("");
  useEffect(() => {
    let current = true;
    setQr("");
    if (link)
      void QRCode.toDataURL(link, { width: 800, margin: 4 })
        .then((value) => {
          if (current) setQr(value);
        })
        .catch(() => toast.error("Unable to generate QR code."));
    return () => {
      current = false;
    };
  }, [link]);
  return (
    <div className="mx-auto max-w-3xl space-y-5" data-testid="cash-tool">
      <PageHead
        title="Cash buyer page"
        sub="Share your page with investors. Each signup goes to your inbox and sends you an email."
      />
      {error ? (
        <button onClick={() => void reload()}>{apiErrorMessage(error)} · Try again</button>
      ) : !data ? (
        <p>Loading links…</p>
      ) : null}
      {link && mine ? (
        <Card>
          <div className="flex flex-wrap items-center gap-5">
            <div className="min-w-0 flex-1 basis-72">
              <h2 className="font-display text-2xl">{mine.name}</h2>
              <p className="my-3">
                Buyers choose residential or commercial, then tell you their preferred locations, price ranges and
                investment criteria.
              </p>
              <p className="select-all break-all rounded-xl bg-[#F7F5F1] p-3" data-testid="cash-url">
                {link}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={btnDark} onClick={() => void copy(link)}>
                  <Copy size={17} />
                  Copy link
                </button>
                <a className={btnLight} href={link} target="_blank" rel="noreferrer">
                  <ExternalLink size={17} />
                  Open it
                </a>
                {typeof navigator.share === "function" && (
                  <button
                    className={btnLight}
                    onClick={() =>
                      void navigator.share({ title: mine.name + " · Cash buyer list", url: link }).catch((e) => {
                        if (e.name !== "AbortError") toast.error("Unable to share. Copy the link instead.");
                      })
                    }
                  >
                    <Share2 size={17} />
                    Share
                  </button>
                )}
              </div>
            </div>
            {qr && (
              <a
                className="flex flex-col items-center text-sm font-semibold"
                download={mine.path.split("/").pop() + "-cash-buyers-qr.png"}
                href={qr}
              >
                <img className="size-44" src={qr} alt="Cash buyer page QR code" />
                <span className="flex gap-2">
                  <Download size={17} />
                  Download QR code
                </span>
              </a>
            )}
          </div>
        </Card>
      ) : (
        data && <p>No buyer page is available for your account.</p>
      )}
      {data?.staff && (
        <Card>
          <div className="flex flex-wrap items-center justify-between">
            <h2 className="font-display text-xl">All buyer pages ({data.items.length})</h2>
            <button
              className={btnLight}
              onClick={() => void copy(data.items.map((i) => i.name + " " + url(i.path)).join("\n"))}
            >
              Copy all
            </button>
          </div>
          {data.items.map((item) => (
            <div key={item.path} className="flex items-center gap-4 border-b py-3">
              <div className="min-w-0 flex-1">
                <strong>{item.name}</strong>
                <p className="break-all text-sm">{item.path}</p>
              </div>
              <button aria-label={"Copy link for " + item.name} onClick={() => void copy(url(item.path))}>
                <Copy size={18} />
              </button>
              <a href={item.path} target="_blank" rel="noreferrer" aria-label={"Open page for " + item.name}>
                <ExternalLink size={18} />
              </a>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
