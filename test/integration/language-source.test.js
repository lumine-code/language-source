const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");

describe("language-source", function () {
  // The package ships no grammar and no code: it is the scoped defaults every
  // `source.*` grammar inherits when its own package sets nothing. Those
  // defaults are the whole contract. Borrow the CSV parser under a synthetic
  // source scope so this suite does not depend on CSV's own comment policy.
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-source");
    await lumine.packages.activatePackage("language-csv");
  });

  function settingFor(key, scope) {
    return lumine.config.get(`editor.${key}`, { scope: [scope] });
  }

  it("applies C-style comment delimiters to any source scope", function () {
    assert.equal(settingFor("commentStart", "source.example"), "/*");
    assert.equal(settingFor("commentEnd", "source.example"), "*/");
  });

  it("leaves scopes outside source.* alone", function () {
    assert.notEqual(settingFor("commentStart", "text.plain"), "/*");
  });

  it("applies the defaults when a source scope has no comment policy", async function () {
    const csv = lumine.grammars.grammarForScopeName("source.csv");
    const grammar = lumine.grammars.createGrammar(csv.grammarFilePath, {
      ...csv.definition,
      name: "Unconfigured source fixture",
      scopeName: "source.source-default-spec",
      fileTypes: [],
      injectionNames: [],
    });
    const registration = lumine.grammars.addGrammar(grammar);
    let editor;
    try {
      editor = await lumine.workspace.open(
        path.join(__dirname, "../../spec/fixtures", "sample.csv"),
      );
      editor.setGrammar(grammar);
      await editor.whenGrammarSettled();

      assert.equal(editor.getGrammar().scopeName, "source.source-default-spec");
      const comments = await editor.getCommentDelimitersForBufferPosition([0, 0]);
      assert.deepEqual(comments.block, ["/*", "*/"]);
      await editor.toggleLineCommentsForBufferRows(0, 0);
      await editor.whenGrammarSettled();
      assert.equal(editor.lineTextForBufferRow(0), "/* name,value */");
    } finally {
      editor?.destroy();
      registration.dispose();
      grammar.deactivate();
    }
  });
});
