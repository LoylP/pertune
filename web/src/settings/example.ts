import type { Language } from "../language";

/** One title in every language, to show how two of them look together. */
export const EXAMPLE: Record<Language, string> = {
  vi: "Model mới đọc được cả tập giấy tờ trong một lần",
  en: "A new model reads a whole file of papers at once",
  ja: "新しいモデルは書類一式を一度に読み取る",
  ko: "새 모델은 서류 전체를 한 번에 읽는다",
  zh: "新模型可一次读完整份文件",
  fr: "Un nouveau modèle lit tout un dossier d'un coup",
  de: "Ein neues Modell liest eine ganze Akte auf einmal",
  es: "Un modelo nuevo lee un expediente entero de una vez",
};
