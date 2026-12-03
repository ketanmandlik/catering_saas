import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseOptions, loadProjectEnvironment } from './database.config';

loadProjectEnvironment();

export default new DataSource(databaseOptions());
