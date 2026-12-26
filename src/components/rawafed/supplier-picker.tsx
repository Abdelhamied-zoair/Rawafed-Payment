import { useQuery } from "@tanstack/react-query";
import { Building2, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supplierOptionsQuery, type Supplier } from "@/lib/queries";

/** Search-as-you-type supplier chooser. */
export function SupplierPicker(props: {
  id: string;
  selected: { id: string; supplier_name: string } | null;
  onSelect: (supplier: Supplier) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data, isFetching } = useQuery({ ...supplierOptionsQuery(search), enabled: open });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={props.id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={props.invalid ? true : undefined}
          disabled={props.disabled}
          className="w-full justify-between font-normal aria-invalid:border-destructive"
        >
          <span className={props.selected ? "truncate" : "truncate text-muted-foreground"}>
            {props.selected ? props.selected.supplier_name : "ابحث عن المورد واختره"}
          </span>
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="اسم المورد، البنك أو الرقم الضريبي…" value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{isFetching ? "جارٍ البحث…" : "لا توجد نتائج."}</CommandEmpty>
            <CommandGroup>
              {(data ?? []).map((s) => (
                <CommandItem
                  key={s.id}
                  value={s.id}
                  onSelect={() => {
                    props.onSelect(s);
                    setOpen(false);
                  }}
                >
                  <Building2 className="text-primary" />
                  <span className="grid min-w-0">
                    <span className="truncate font-semibold">{s.supplier_name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {s.bank_name} · {s.tax_number}
                    </span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
