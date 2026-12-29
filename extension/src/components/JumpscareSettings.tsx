import {
  Button,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import type { Settings } from "../jumpscare/trigger";

type Props = {
  settings: Settings;
  labels: string[];
  disabled: boolean;
  onChange: (settings: Partial<Settings>) => void;
  onTest: () => void;
};

const options = [
  {
    key: "duration",
    label: "Observation window (s)",
    values: [10, 20, 30, 40, 50, 60],
  },
  {
    key: "probability",
    label: "Probability (%)",
    values: [5, 10, 20, 30, 40, 50, 75, 100],
  },
  {
    key: "cooldown",
    label: "Cooldown (s)",
    values: [10, 20, 30, 60, 120, 180, 300],
  },
] as const;

export function JumpscareSettings({
  settings,
  labels,
  disabled,
  onChange,
  onTest,
}: Props) {
  return (
    <Stack spacing={2}>
      <Typography variant="h6">Jumpscare</Typography>

      <FormControlLabel
        label="Enable automatic jumpscares"
        control={
          <Switch
            checked={settings.enabled}
            disabled={disabled}
            onChange={(_, enabled) => onChange({ enabled })}
          />
        }
      />

      <FormControlLabel
        label="Require dominant expression"
        control={
          <Switch
            checked={settings.requireDominance}
            disabled={disabled}
            onChange={(_, requireDominance) => onChange({ requireDominance })}
          />
        }
      />

      <TextField
        select
        size="small"
        label="Target expression"
        value={settings.target}
        disabled={disabled || !labels.length}
        onChange={(event) => onChange({ target: event.target.value })}
      >
        {(labels.length ? labels : [settings.target]).map((label) => (
          <MenuItem key={label} value={label}>
            {label}
          </MenuItem>
        ))}
      </TextField>

      {options.map(({ key, label, values }) => (
        <TextField
          key={key}
          select
          size="small"
          label={label}
          value={settings[key]}
          disabled={
            disabled || (key === "duration" && !settings.requireDominance)
          }
          onChange={(event) => onChange({ [key]: Number(event.target.value) })}
        >
          {values.map((value) => (
            <MenuItem key={value} value={value}>
              {value}
            </MenuItem>
          ))}
        </TextField>
      ))}

      <Button variant="outlined" disabled={disabled} onClick={onTest}>
        Test jumpscare
      </Button>
    </Stack>
  );
}
