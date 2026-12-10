import { IconFile, IconFolder, IconImage } from "../../shared/ui/icons";
import { parseUserContent } from "./attachments";

type Props = {
  content: string;
};

function AttachIcon({ kind }: { kind: "image" | "video" | "audio" | "file" | "folder" }) {
  if (kind === "folder") return <IconFolder />;
  if (kind === "image" || kind === "video") return <IconImage />;
  return <IconFile />;
}

export function AskUserMessage({ content }: Props) {
  const { text, attachments } = parseUserContent(content);

  return (
    <div className="ask-user-msg">
      {attachments.length > 0 && (
        <ul className="ask-user-attach">
          {attachments.map((item, index) => (
            <li key={`${item.kind}-${item.name}-${index}`} className="ask-user-chip">
              <span className="ask-user-chip-icon" aria-hidden="true">
                <AttachIcon kind={item.kind} />
              </span>
              <span className="ask-user-chip-name">{item.name}</span>
            </li>
          ))}
        </ul>
      )}
      {text ? <p>{text}</p> : null}
    </div>
  );
}
