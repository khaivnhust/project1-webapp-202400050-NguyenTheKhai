import React from 'react';
import { Box, Paper, Typography } from '@mui/material';

export default function OutputPanel({ stdout }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5 }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
        Kết quả đầu ra (stdout)
      </Typography>
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 1.25,
          minHeight: 68,
          maxHeight: 160,
          overflow: 'auto',
          borderRadius: 1,
          bgcolor: '#0f172a',
          color: '#e2e8f0',
          fontFamily: 'monospace',
          fontSize: '0.84rem',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {stdout ? stdout : '(Chưa có dữ liệu xuất ra)'}
      </Box>
    </Paper>
  );
}
