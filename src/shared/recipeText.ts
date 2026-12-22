/**
 * Turns a recipe's Markdown into text that reads well when pasted anywhere.
 * Lists already do, so their dashes, numbers and indents stay.
 */
export function recipeToPlainText(recipe: string): string {
  return recipe
    .replace(/^ *#{1,6} +/gm, '') // headings
    .replace(/^ *> ?/gm, '') // quotes
    .replace(/^( *[-*+] +)\[[ xX]\] +/gm, '$1') // tick boxes
    .replace(/^ *\|?( *:?-{3,}:? *\|)+( *:?-{3,}:? *)?\n/gm, '') // the line under a table's headings
    .replace(/^ *\|(.*)\| *$/gm, (_, cells: string) => cells.split('|').map((cell) => cell.trim()).join(' | '))
    .replace(/^ *([-*_])( *\1){2,} *$/gm, '') // dividers
    .replace(/(\*\*|__)(\S|\S.*?\S)\1/g, '$2') // bold
    .replace(/(^|[^\w*])\*([^\s*]|[^\s*][^*\n]*[^\s*])\*(?![\w*])/gm, '$1$2') // italics
    .replace(/(^|\W)_([^\s_]|[^\s_][^_\n]*[^\s_])_(?!\w)/gm, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
