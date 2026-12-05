"use client";

import {
  DURATION_OPTIONS,
  RADIUS_OPTIONS,
  type RoomSettings as RoomSettingsValue,
} from "@/types/game";
import { OptionChips } from "./ui";

interface RoomSettingsProps {
  value: RoomSettingsValue;
  onChange: (settings: RoomSettingsValue) => void;
  /** Ayarları yalnızca oda kurucu değiştirebilir. */
  disabled?: boolean;
}

/** Oyun süresi ve alan yarıçapı ayarları. */
export function RoomSettings({ value, onChange, disabled = false }: RoomSettingsProps) {
  return (
    <div className={`flex flex-col gap-4 ${disabled ? "opacity-60" : ""}`}>
      <OptionChips
        label="Oyun süresi"
        name="duration-minutes"
        value={value.durationMinutes}
        onChange={(durationMinutes) => onChange({ ...value, durationMinutes })}
        options={DURATION_OPTIONS.map((minutes) => ({
          value: minutes,
          label: `${minutes} dk`,
        }))}
      />
      <OptionChips
        label="Alan yarıçapı"
        name="area-radius-meters"
        value={value.areaRadiusMeters}
        onChange={(areaRadiusMeters) => onChange({ ...value, areaRadiusMeters })}
        options={RADIUS_OPTIONS.map((meters) => ({
          value: meters,
          label: meters >= 1000 ? `${meters / 1000} km` : `${meters} m`,
        }))}
      />
      <p className="text-xs text-zinc-500">
        Alan, lobide seçilen merkezin etrafındaki yarıçapı metre olarak verir. Oyun
        süresi bitince kaçaklar yakalanmadıysa oyunu kazanır.
      </p>
    </div>
  );
}
