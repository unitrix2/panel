import React, { useEffect, useState } from "react";
import { Pencil, RotateCcw } from "lucide-react";
import { filenames } from "../engine/filename";
import type { Project } from "../model";
export function Filename({
  p,
  label,
  extension,
  value,
  change,
}: {
  p: Project;
  label: string;
  extension: string;
  value: string;
  change: (v: string) => void;
}) {
  const [now, time] = useState(() => new Date()),
    [editing, edit] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => time(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const base = filenames(p, value, now)(label);
  return (
    <div className="filename">
      <div className="line">
        <b>File name</b>
        <span className="grow" />
        {editing || value ? (
          <button
            type="button"
            data-tip="Automatic name"
            onClick={() => {
              change("");
              edit(false);
            }}
          >
            <RotateCcw />
            Auto
          </button>
        ) : (
          <button
            type="button"
            data-tip="Rename file"
            onClick={() => {
              change(base);
              edit(true);
            }}
          >
            <Pencil />
            Rename
          </button>
        )}
      </div>
      {(editing || value) && (
        <input
          aria-label="Custom file name"
          autoFocus
          type="text"
          value={value}
          onFocus={(e) => e.target.select()}
          onChange={(e) => change(e.target.value)}
        />
      )}
      <output aria-live="off">
        {base}.{extension}
      </output>
    </div>
  );
}
