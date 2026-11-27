import { deleteStructureAction, saveStructureAction } from "@/app/actions/admin";
import { ActionForm, FormField } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Card, EmptyState, Input, Select, Table, td, th } from "@/components/ui";

export type StructureRow = {
  id: number;
  name: string;
  parentId?: number;
  parentLabel?: string;
  description?: string | null;
};

/**
 * Generic CRUD block for the academic hierarchy (field / group / subject / topic).
 * All mutations go through server actions that re-validate and authorize on the server.
 */
export function StructureManager({
  kind,
  singular,
  rows,
  parentField,
  parentLabel,
  parentOptions,
  withDescription,
}: {
  kind: "field" | "group" | "subject" | "topic";
  singular: string;
  rows: StructureRow[];
  parentField?: "fieldId" | "subjectId";
  parentLabel?: string;
  parentOptions?: { id: number; name: string }[];
  withDescription?: boolean;
}) {
  const fields = (r?: StructureRow) => (
    <>
      <input type="hidden" name="kind" value={kind} />
      {r && <input type="hidden" name="id" value={r.id} />}
      {parentField && (
        <FormField name={parentField} label={parentLabel ?? "والد"}>
          <Select name={parentField} defaultValue={r?.parentId ?? ""}>
            <option value="">انتخاب کنید</option>
            {parentOptions?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </FormField>
      )}
      <FormField name="name" label={`عنوان ${singular}`}>
        <Input name="name" defaultValue={r?.name} maxLength={120} />
      </FormField>
      {withDescription && (
        <FormField name="description" label="توضیحات (اختیاری)">
          <Input name="description" defaultValue={r?.description ?? ""} maxLength={500} />
        </FormField>
      )}
    </>
  );

  return (
    <div className="space-y-4">
      <Card>
        <h2 className="mb-3 font-bold text-navy-900">افزودن {singular} جدید</h2>
        <ActionForm action={saveStructureAction} submitLabel="افزودن" resetOnSuccess className="grid gap-3 sm:grid-cols-2 sm:items-end">
          {fields()}
        </ActionForm>
      </Card>

      {rows.length === 0 ? (
        <EmptyState title="موردی برای نمایش وجود ندارد" />
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>عنوان</th>
              {parentField && <th className={th}>{parentLabel}</th>}
              <th className={th}>عملیات</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>
                  <p className="font-medium text-navy-900">{r.name}</p>
                  {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                </td>
                {parentField && <td className={td}>{r.parentLabel}</td>}
                <td className={td}>
                  <div className="flex flex-wrap items-start gap-2">
                    <details className="group min-w-64">
                      <summary className="inline-block cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
                        ویرایش
                      </summary>
                      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <ActionForm action={saveStructureAction} submitLabel="ذخیره">
                          {fields(r)}
                        </ActionForm>
                      </div>
                    </details>
                    <ConfirmButton
                      action={deleteStructureAction.bind(null, kind, r.id)}
                      label="حذف"
                      confirmText={`آیا از حذف «${r.name}» مطمئن هستید؟`}
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
