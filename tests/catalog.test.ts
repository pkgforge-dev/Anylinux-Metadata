import { describe, it as test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = import.meta.dirname ?? dirname(fileURLToPath(import.meta.url));
const rootDir = join(currentDir, "..");
const catalogJs = readFileSync(join(rootDir, "web", "src", "js", "catalog.js"), "utf-8");
const appJs = readFileSync(join(rootDir, "web", "app.js"), "utf-8");

function makeElement(id = "") {
  const children: any[] = [];
  const el: Record<string, any> = {
    id,
    value: "all",
    innerHTML: "",
    innerText: "",
    style: {},
    dataset: {},
    children,
    setAttribute() {},
    addEventListener() {},
    querySelector: () => makeElement(),
    appendChild(child: any) {
      children.push(child);
    },
  };
  return el;
}

function setupCatalogSandbox(items: any[]) {
  const selectEl = makeElement("catalogCategoryFilter");
  const gridEl = makeElement("catalogGrid");
  const countEl = makeElement("catalogResultsCount");
  const searchEl = makeElement("catalogSearch");
  searchEl.value = "";
  const sortEl = makeElement("catalogSortFilter");
  sortEl.value = "name-asc";
  const clearEl = makeElement("catalogSearchClear");

  const elements: Record<string, any> = {
    catalogSearch: searchEl,
    catalogCategoryFilter: selectEl,
    catalogSortFilter: sortEl,
    catalogSearchClear: clearEl,
    catalogGrid: gridEl,
    catalogResultsCount: countEl,
  };

  const sandbox: Record<string, any> = {
    document: {
      getElementById: (id: string) => elements[id] || null,
      createElement: () => makeElement(),
    },
    window: { addEventListener() {} },
    catalogList: items,
    escapeHtml: (s: string) => s,
    escapeAttr: (s: string) => s,
    getPrimaryIconUrl: (slug: string) => `icons/${slug}.png`,
    ICONS: { eye: "", edit: "", copy: "" },
    navigateToApp: () => {},
    loadAppIntoStudio: () => {},
    switchTab: () => {},
    copyTextToClipboard: () => {},
    showToast: () => {},
  };

  const fn = new Function(
    "sandbox",
    `
    const {
      document, window, catalogList, escapeHtml, escapeAttr,
      getPrimaryIconUrl, ICONS, navigateToApp, loadAppIntoStudio,
      switchTab, copyTextToClipboard, showToast
    } = sandbox;
    ${catalogJs}
    return { populateCategoryFilter, renderCatalogGrid, getItemCategories };
    `
  );
  Object.assign(sandbox, fn(sandbox));

  return { sandbox, selectEl, gridEl, countEl };
}

describe("Catalog Category Filter Consistency", () => {
  test("Bundled web/app.js stays in sync with web/src/js/catalog.js", () => {
    const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
    assert.ok(
      normalize(appJs).includes(normalize(catalogJs)),
      "web/app.js must include the latest web/src/js/catalog.js code"
    );
  });

  test("Dropdown category counts match filtered grid counts for primary and secondary categories", () => {
    const sampleItems = [
      {
        slug: "candle",
        appstream: { metadata: { name: "Candle", categories: ["Science", "Engineering", "Utility"] } },
      },
      {
        slug: "flatcam",
        appstream: { metadata: { name: "FlatCAM", categories: ["Science", "Engineering"] } },
      },
      {
        slug: "qdash",
        appstream: { metadata: { name: "QDash", categories: ["Education", "Robotics", "Engineering"] } },
      },
    ];

    const { sandbox, selectEl, gridEl } = setupCatalogSandbox(sampleItems);
    sandbox.populateCategoryFilter();

    const options = new Map<string, string>();
    for (const opt of selectEl.children) {
      options.set(opt.value, opt.innerText);
    }

    assert.equal(options.get("Engineering"), "Engineering (3)");
    assert.equal(options.get("Science"), "Science (2)");
    assert.equal(options.get("Education"), "Education (1)");
    assert.equal(options.get("Robotics"), "Robotics (1)");
    assert.equal(options.get("Utility"), "Utility (1)");

    for (const [category, label] of options.entries()) {
      const match = label.match(/\((\d+)\)$/);
      assert.ok(match, `Option "${label}" should include count`);
      const expectedCount = Number(match[1]);

      selectEl.value = category;
      gridEl.children.length = 0;
      sandbox.renderCatalogGrid();
      assert.equal(
        gridEl.children.length,
        expectedCount,
        `Filtered card count for ${category} should match dropdown count (${expectedCount})`
      );
    }
  });
});
