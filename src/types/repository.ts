export type DocumentType =
  | 'Skripsi'
  | 'Tesis'
  | 'Disertasi'
  | 'Jurnal'
  | 'Artikel Ilmiah'
  | 'Laporan Penelitian'
  | 'Dokumen Akademik';

export const DOCUMENT_TYPES: DocumentType[] = [
  'Skripsi',
  'Tesis',
  'Disertasi',
  'Jurnal',
  'Artikel Ilmiah',
  'Laporan Penelitian',
  'Dokumen Akademik',
];

export type CollectionStatus = 'pending' | 'published' | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  affiliation: string;
  department: string;
  status: 'active' | 'suspended';
  created_at: string;
  download_count?: number;
  favorite_count?: number;
}

export interface Author {
  id: string;
  name: string;
  email: string;
  affiliation: string;
  orcid: string;
  bio: string;
  collection_count?: number;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  description: string;
  collection_count?: number;
}

export interface CollectionItem {
  id: string;
  dc_title: string;
  dc_description: string;
  dc_type: DocumentType;
  dc_date: number;
  dc_date_full: string;
  dc_publisher: string;
  dc_identifier: string;
  dc_language: 'id' | 'en';
  dc_rights: string;
  dc_format: string;
  dc_source: string;
  dc_coverage: string;
  dc_relation: string;
  keywords: string;
  status: CollectionStatus;
  verification_note: string;
  pdf_filename: string;
  pdf_original_name: string;
  pdf_size: number;
  downloads_count: number;
  views_count: number;
  submitted_by: string | null;
  verified_by: string | null;
  created_at: string;
  updated_at: string;
  authors: Author[];
  subjects: Subject[];
  is_favorite: boolean;
  pdf_url: string;
}

export interface RepositoryStats {
  totalCollections: number;
  totalAuthors: number;
  totalDownloads: number;
  totalSubjects: number;
  byType: { type: DocumentType; count: number }[];
  years: number[];
}

export interface DownloadHistoryItem {
  history_id: string;
  downloaded_at: string;
  id: string;
  dc_title: string;
  dc_type: DocumentType;
  dc_date: number;
  dc_identifier: string;
  pdf_original_name: string;
  pdf_size: number;
}

export type AppView = 'home' | 'catalog' | 'detail' | 'about' | 'workspace' | 'admin';
