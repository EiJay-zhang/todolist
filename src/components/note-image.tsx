"use client";

import { useEffect, useState } from "react";
import { apiBlob } from "@/lib/client-api";
import { isDesktopApp } from "@/lib/runtime";

function isApiImage(src: string) {
  return src.startsWith("/api/");
}

export function useNoteImageUrl(src: string) {
  const remote = isDesktopApp() && isApiImage(src);
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (!remote) {
      return;
    }
    let objectUrl = "";
    let cancel = false;
    void apiBlob(src, "图片加载失败").then(
      (blob) => {
        if (cancel) {
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      },
      () => {
        if (!cancel) {
          setUrl("");
        }
      },
    );
    return () => {
      cancel = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [remote, src]);

  return remote ? url : src;
}

export function NoteImage({ src, className }: { src: string; className: string }) {
  const url = useNoteImageUrl(src);
  if (!url) {
    return null;
  }
  return <img src={url} alt="" className={className} />;
}
