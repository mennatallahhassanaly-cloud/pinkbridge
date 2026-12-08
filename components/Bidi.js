// Direction helpers for text that is not interface text.
//
// <Ltr>  : medication names, strengths, doses, times, e-mails. Always left-to-right,
//          so "500 mg" or "08:00" never flips inside an Arabic sentence.
// <Auto> : anything a person typed (names, instructions, reasons, notes, messages).
//          The browser picks the direction from the first strong character, so an
//          Arabic note on an English screen (and the reverse) reads correctly.
// Neither component changes the text: it is shown exactly as entered.
export function Ltr({ children, className = "" }) {
  return (
    <bdi dir="ltr" className={className}>
      {children}
    </bdi>
  );
}

export function Auto({ children, className = "", as: Tag = "bdi" }) {
  return (
    <Tag dir="auto" className={className}>
      {children}
    </Tag>
  );
}
