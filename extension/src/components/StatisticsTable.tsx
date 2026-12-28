import {
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import type { Statistics } from "../statistics/statistics";

type Props = {
  statistics: Statistics;
  labels: string[];
  onReset: () => void;
};

function percent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

export function StatisticsTable({ statistics, labels, onReset }: Props) {
  const { total, invalid, classes } = statistics;

  return (
    <Stack spacing={1}>
      <Typography variant="h6">Session statistics</Typography>

      <Typography>
        Predictions: {total} | Invalid frames: {invalid}
      </Typography>

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Expression</TableCell>
              <TableCell align="right">Count</TableCell>
              <TableCell align="right">Frequency</TableCell>
              <TableCell align="right">Avg</TableCell>
              <TableCell align="right">Min</TableCell>
              <TableCell align="right">Max</TableCell>
            </TableRow>
          </TableHead>

          <TableBody>
            {labels.map((label) => {
              const entry = classes[label];
              const count = entry?.count ?? 0;

              return (
                <TableRow key={label}>
                  <TableCell>{label}</TableCell>
                  <TableCell align="right">{count}</TableCell>
                  <TableCell align="right">
                    {total ? percent(count / total) : "-"}
                  </TableCell>
                  <TableCell align="right">
                    {entry ? percent(entry.sum / count) : "-"}
                  </TableCell>
                  <TableCell align="right">
                    {entry ? percent(entry.min) : "-"}
                  </TableCell>
                  <TableCell align="right">
                    {entry ? percent(entry.max) : "-"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Button variant="outlined" onClick={onReset}>
        Reset statistics
      </Button>
    </Stack>
  );
}
