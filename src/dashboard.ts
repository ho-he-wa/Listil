// dashboard.ts — オプション（Export / Import）

import { ExportImportStore } from "@/contexts/global-settings/application/ExportImportStore";

document.addEventListener("DOMContentLoaded", async () => {
  const exportImportStore = new ExportImportStore();

  const exportButton = document.getElementById(
    "export-button"
  ) as HTMLButtonElement;
  exportButton.addEventListener("click", async () => {
    const data = await exportImportStore.export();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chrome-settings.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  const importFileInput = document.getElementById(
    "import-file"
  ) as HTMLInputElement;
  const importButton = document.getElementById(
    "import-button"
  ) as HTMLButtonElement;
  importButton.addEventListener("click", () => {
    const file = importFileInput.files?.[0];
    if (!file) {
      alert("ファイルを選択してください");
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        await exportImportStore.import(text);
        alert("インポート完了。必要に応じて拡張を再読み込みしてください。");
      } catch {
        alert("読み込んだファイルが不正です。");
      }
    };
    reader.readAsText(file);
  });
});
