function unwrapExport(node) {
  switch (node.type) {
    case "ExportNamedDeclaration":
    case "ExportDefaultDeclaration":
      return node.declaration;
    default:
      return node;
  }
}

function isFunctionExpression(node) {
  switch (node?.type) {
    case "ArrowFunctionExpression":
    case "FunctionExpression":
      return true;
    case "TSAsExpression":
    case "TSNonNullExpression":
    case "TSSatisfiesExpression":
    case "TSTypeAssertion":
      return isFunctionExpression(node.expression);
    default:
      return false;
  }
}

function isFunctionDefinition(node) {
  const definition = unwrapExport(node);

  switch (definition?.type) {
    case "FunctionDeclaration":
    case "TSDeclareFunction":
    case "MethodDefinition":
      return true;
    case "VariableDeclaration":
      return definition.declarations.some(({ init }) =>
        isFunctionExpression(init),
      );
    case "Property":
    case "PropertyDefinition":
      return isFunctionExpression(definition.value);
    default:
      return isFunctionExpression(definition);
  }
}

function isOverloadPair(sourceCode, previous, next) {
  const first = unwrapExport(previous);
  const second = unwrapExport(next);

  if (first.type === "TSDeclareFunction") {
    return (
      (second.type === "TSDeclareFunction" ||
        second.type === "FunctionDeclaration") &&
      first.id?.name === second.id?.name
    );
  }

  return (
    first.type === "MethodDefinition" &&
    first.value.type === "TSEmptyBodyFunctionExpression" &&
    second.type === "MethodDefinition" &&
    first.kind === second.kind &&
    first.static === second.static &&
    first.computed === second.computed &&
    sourceCode.getText(first.key) === sourceCode.getText(second.key)
  );
}

function hasBlankLine(items) {
  return items.some(
    (item, index) =>
      index > 0 && item.loc.start.line - items[index - 1].loc.end.line > 1,
  );
}

function findGap(previous, between, next) {
  // Keep the comma and any same-line comments with the preceding definition.
  let left = previous;

  for (const token of between) {
    const isComma = token.type === "Punctuator" && token.value === ",";

    if (!isComma && token.loc.start.line !== left.loc.end.line) {
      return [left, token];
    }

    left = token;
  }

  return [left, next];
}

export default {
  meta: {
    type: "layout",
    fixable: "whitespace",
    schema: [],
    messages: {
      missing: "Expected a blank line between function definitions.",
    },
  },

  create(context) {
    const { sourceCode } = context;
    const lineEnding = sourceCode.text.match(/\r\n|\n|\r/u)?.[0] ?? "\n";

    function checkNeighbors(nodes) {
      for (let index = 1; index < nodes.length; index += 1) {
        const previous = nodes[index - 1];
        const next = nodes[index];

        if (
          !isFunctionDefinition(previous) ||
          !isFunctionDefinition(next) ||
          isOverloadPair(sourceCode, previous, next)
        ) {
          continue;
        }

        const between = sourceCode.getTokensBetween(previous, next, {
          includeComments: true,
        });

        if (hasBlankLine([previous, ...between, next])) {
          continue;
        }

        const [left, right] = findGap(previous, between, next);
        const indentation =
          sourceCode.lines[right.loc.start.line - 1].match(/^[\t ]*/u)[0];

        context.report({
          node: next,
          messageId: "missing",
          fix(fixer) {
            return fixer.replaceTextRange(
              [left.range[1], right.range[0]],
              lineEnding + lineEnding + indentation,
            );
          },
        });
      }
    }

    return {
      "Program, BlockStatement, StaticBlock, TSModuleBlock, ClassBody": (
        node,
      ) => {
        checkNeighbors(node.body);
      },

      SwitchCase: (node) => checkNeighbors(node.consequent),

      ObjectExpression: (node) => checkNeighbors(node.properties),
    };
  },
};
