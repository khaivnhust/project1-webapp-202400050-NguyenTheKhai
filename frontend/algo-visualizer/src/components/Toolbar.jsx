import React, { useState } from 'react';
import {
  AppBar,
  Box,
  Button,
  CircularProgress,
  Collapse,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Toolbar as MuiToolbar,
  Typography,
} from '@mui/material';
import CodeIcon from '@mui/icons-material/Code';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import EditIcon from '@mui/icons-material/Edit';
import InputIcon from '@mui/icons-material/Input';

const LANGUAGE_LABELS = {
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  python: 'Python',
};

export default function Toolbar({
  languages,
  language,
  onLanguageChange,
  examples,
  selectedExampleId,
  onExampleChange,
  stdin,
  onStdinChange,
  onRun,
  running,
  isViewingTrace,
  onEditCode,
}) {
  const [showStdin, setShowStdin] = useState(false);

  return (
    <Box>
      <AppBar position="static" color="default" elevation={1} sx={{ bgcolor: '#ffffff' }}>
        <MuiToolbar
          sx={{
            gap: 1.5,
            flexWrap: 'wrap',
            py: 1,
            minHeight: '58px !important',
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mr: 1 }}>
            <CodeIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem', color: 'text.primary' }}>
              Trực quan hóa thuật toán
            </Typography>
          </Stack>

          <FormControl size="small" sx={{ minWidth: 115 }}>
            <InputLabel id="lang-select-label">Ngôn ngữ</InputLabel>
            <Select
              labelId="lang-select-label"
              value={language}
              label="Ngôn ngữ"
              onChange={(e) => onLanguageChange(e.target.value)}
              disabled={running}
            >
              {languages.map((lang) => (
                <MenuItem key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang] || lang}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl size="small" sx={{ minWidth: 240, maxWidth: 320, flexGrow: { xs: 1, md: 0 } }}>
            <InputLabel id="example-select-label">Ví dụ mẫu</InputLabel>
            <Select
              labelId="example-select-label"
              value={selectedExampleId}
              label="Ví dụ mẫu"
              onChange={(e) => onExampleChange(e.target.value)}
              disabled={running || examples.length === 0}
            >
              {examples.length === 0 && (
                <MenuItem value="" disabled>
                  Chưa có ví dụ cho ngôn ngữ này
                </MenuItem>
              )}
              {examples.map((ex) => (
                <MenuItem key={ex.id} value={ex.id}>
                  {ex.category ? `[${ex.category}] ${ex.name}` : ex.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button
            variant={showStdin ? 'contained' : 'outlined'}
            color="secondary"
            size="small"
            startIcon={<InputIcon />}
            onClick={() => setShowStdin((v) => !v)}
          >
            Đầu vào (stdin)
          </Button>

          <Box sx={{ flexGrow: 1 }} />

          {isViewingTrace && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<EditIcon />}
              onClick={onEditCode}
              disabled={running}
            >
              Sửa mã nguồn
            </Button>
          )}

          <Button
            variant="contained"
            color="primary"
            startIcon={running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
            onClick={onRun}
            disabled={running}
            sx={{ fontWeight: 600, px: 2.5 }}
          >
            {running ? 'Đang chạy...' : 'Chạy'}
          </Button>
        </MuiToolbar>
      </AppBar>

      <Collapse in={showStdin}>
        <Paper
          square
          elevation={0}
          sx={{
            px: 2,
            py: 1.5,
            borderBottom: '1px solid',
            borderColor: 'divider',
            bgcolor: '#f8fafc',
          }}
        >
          <TextField
            label="Dữ liệu đầu vào chuẩn (stdin)"
            placeholder="Nhập dữ liệu stdin (nếu chương trình đọc từ bàn phím)..."
            multiline
            minRows={2}
            maxRows={5}
            fullWidth
            size="small"
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
            InputProps={{
              sx: { fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: '#fff' },
            }}
          />
        </Paper>
      </Collapse>
    </Box>
  );
}
