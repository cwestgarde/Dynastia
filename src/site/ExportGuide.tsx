const GUIDE: Array<[string, string]> = [
  ['Ancestry', 'Open your tree on a computer, go to Tree settings, then choose Export tree.'],
  ['MyHeritage', 'Under Family tree, open Manage trees and choose Export to GEDCOM.'],
  ['Family Tree Maker', 'Choose File, then Export, and pick GEDCOM as the format.'],
  ['RootsMagic', 'Choose File, then Export data, and pick GEDCOM.'],
  ['Gramps', 'Open the Family Trees menu, choose Export, and pick GEDCOM.'],
]

export function ExportGuide() {
  return (
    <details className="guide">
      <summary>How to get a .ged file</summary>
      <dl>
        {GUIDE.map(([name, steps]) => (
          <div key={name}><dt>{name}</dt><dd>{steps}</dd></div>
        ))}
      </dl>
      <p>Menus change from time to time. If you cannot find it, search the program’s help for “export GEDCOM”. Choose UTF-8 if you are asked about text.</p>
    </details>
  )
}
