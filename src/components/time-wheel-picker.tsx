"use client";

import { WheelPicker, WheelPickerWrapper, type WheelPickerOption } from "@ncdai/react-wheel-picker";

const hours: WheelPickerOption<string>[] = Array.from({ length: 24 }, (_, hour) => {
  const value = String(hour).padStart(2, "0");
  return { value, label: value };
});

const minutes: WheelPickerOption<string>[] = Array.from({ length: 60 }, (_, minute) => {
  const value = String(minute).padStart(2, "0");
  return { value, label: value };
});

type TimeWheelPickerProps = {
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
};

export function TimeWheelPicker({ id, label, value, onValueChange }: TimeWheelPickerProps) {
  const [selectedHour = "09", selectedMinute = "00"] = value.split(":");
  const changeHour = (hour: string) => onValueChange(`${hour}:${selectedMinute}`);
  const changeMinute = (minute: string) => onValueChange(`${selectedHour}:${minute}`);

  return (
    <div aria-labelledby={`${id}-label`} className="rounded-lg border border-input bg-muted/40 p-2" role="group">
      <span className="sr-only" id={`${id}-label`}>{label}</span>
      <WheelPickerWrapper className="h-40">
        <WheelPicker
          classNames={{ optionItem: "text-muted-foreground", highlightWrapper: "border-y border-input bg-background/80", highlightItem: "text-foreground" }}
          infinite
          onValueChange={changeHour}
          optionItemHeight={32}
          options={hours}
          value={selectedHour}
          visibleCount={12}
        />
        <WheelPicker
          classNames={{ optionItem: "text-muted-foreground", highlightWrapper: "border-y border-input bg-background/80", highlightItem: "text-foreground" }}
          infinite
          onValueChange={changeMinute}
          optionItemHeight={32}
          options={minutes}
          value={selectedMinute}
          visibleCount={12}
        />
      </WheelPickerWrapper>
    </div>
  );
}
