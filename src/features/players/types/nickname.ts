import { z } from "zod";

import { PLAYERS_COPY } from "../copy";
import { hasInvisibleCharacters, isBlockedNickname, NICKNAME_MAX, NICKNAME_MIN, nicknameLength, normalizeNickname } from "../lib/nickname";

const copy = PLAYERS_COPY.nickname;

/** Shared by the nickname form and the guest / rename Server Actions. Outputs the normalized nickname. */
export const nicknameSchema = z
  .string()
  .max(200, copy.tooLong)
  .transform(normalizeNickname)
  .superRefine((nickname, ctx) => {
    if (nicknameLength(nickname) < NICKNAME_MIN) ctx.addIssue({ code: "custom", message: copy.tooShort });
    else if (nicknameLength(nickname) > NICKNAME_MAX) ctx.addIssue({ code: "custom", message: copy.tooLong });
    else if (hasInvisibleCharacters(nickname)) ctx.addIssue({ code: "custom", message: copy.invalidCharacters });
    else if (isBlockedNickname(nickname)) ctx.addIssue({ code: "custom", message: copy.profane });
  });

export const nicknameFormSchema = z.object({ nickname: nicknameSchema });

export type NicknameFormInput = z.input<typeof nicknameFormSchema>;
