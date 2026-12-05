import * as React from "react";

type ScriptProps = {
  children?: React.ReactNode;
  src?: string;
  id?: string;
  strategy?: string;
  [key: string]: unknown;
};

export default function NextScriptStub({ id }: ScriptProps) {
  return <span data-testid="next-script" data-script-id={id ?? ""} />;
}
