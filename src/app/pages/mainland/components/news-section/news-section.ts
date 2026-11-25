import { Component, inject, OnInit, signal } from '@angular/core';
import { CatalogService } from '../../../../services/catalog.service';
import { NewsItem } from '../../models';
import { NewsCard } from '../news-card/news-card';

@Component({
  selector: 'app-news-section',
  imports: [NewsCard],
  templateUrl: './news-section.html',
  styleUrl: './news-section.scss',
})
export class NewsSection implements OnInit {
  private readonly catalog = inject(CatalogService);
  protected readonly news = signal<NewsItem[]>([]);

  ngOnInit(): void {
    this.catalog.getNews().subscribe((items) => this.news.set(items));
  }
}
