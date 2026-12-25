import React, { useEffect, useState } from "react";
import { api, session } from "./client";
import { display, Head, safe, sync } from "./sync";
import { notice } from "../Dialogs";
export function Similar({ numbers }: { numbers: string[] }) {
  const [matches, show] = useState<Head[]>([]);
  const id = sync((s) => s.head?.id);
  const query = numbers.filter((n) => n.trim().length >= 4).join(" ");
  useEffect(() => {
    let active = true;
    show([]);
    if (!query || !session?.me) return;
    const timer = setTimeout(
      () =>
        api<Head[]>("projects")
          .then((rows) => {
            if (active)
              show(
                rows
                  .filter(
                    (r) =>
                      !r.deleted &&
                      r.id !== id &&
                      numbers.some(
                        (n) =>
                          n.trim().length >= 4 &&
                          r.route
                            .split(" · ")[0]
                            .split(/[^0-9]+/)
                            .includes(n.trim()),
                      ),
                  )
                  .slice(0, 2),
              );
          })
          .catch(() => {}),
      500,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, id]);
  return (
    <>
      {matches.map((r) => (
        <div key={r.id} className="accountRow">
          <small>
            {r.shared ? "Master" : "Existing train"} · {r.name}
          </small>
          <button
            onClick={async () => {
              try {
                await safe();
                const x = await api("open", { id: r.id });
                await display(x.data, x.head);
              } catch (e) {
                notice(String(e));
              }
            }}
          >
            Open existing
          </button>
          <button onClick={() => show([])}>Keep separate</button>
        </div>
      ))}
    </>
  );
}
