---
title: PGSync
hide:
  - navigation
  - toc
---

<div class="home-hero" markdown>

# <span class="home-hl">Change</span> a row. Watch search change with it.

<p class="home-hero__lede">PGSync keeps <strong>Elasticsearch</strong> and <strong>OpenSearch</strong> in sync with <strong>PostgreSQL</strong>, <strong>MySQL</strong> and <strong>MariaDB</strong> in real time. Try it: edit a title in the table below.</p>

<div class="hero-actions" markdown>
[Get started :material-arrow-right:](getting-started/setup.md){ .md-button .md-button--primary }
[Explore Semantic](pro/index.md){ .md-button }
[<span class="home-live-dot" aria-hidden="true"></span> Try the live demo :material-arrow-top-right:](https://demo.pgsync.com){ .md-button target="_blank" rel="noopener" }
<span class="home-install"><span>$</span> pip install pgsync</span>
</div>

</div>

<div class="pgl" id="pgl" role="region" aria-label="Live PGSync playground"></div>

<div class="pgs" id="pgs" role="region" aria-label="Search the playground index by meaning"></div>

## One sync engine, four products

<div class="grid cards home-features home-products" markdown>

-   :material-magnify:{ .lg .middle } **PGSync Semantic**

    <span class="home-tag">From $29/mo</span>

    Semantic and hybrid search on your own data. Embeddings update only when the meaning changes. Includes an MCP server for AI agents.

    [Explore Semantic :material-arrow-right:](pro/index.md)

-   :material-sync:{ .lg .middle } **PGSync**

    <span class="home-tag">Free, MIT</span>

    The open-source sync engine. Nested JSON documents in Elasticsearch and OpenSearch, kept in sync in real time.

    [Get started :material-arrow-right:](getting-started/setup.md)

-   :material-chart-box-outline:{ .lg .middle } **PGSync ClickHouse**

    <span class="home-tag">Mirror free, from $19/mo</span>

    Stream Postgres into ClickHouse. Mirror one table, or flatten a whole tree into one wide table.

    [Explore ClickHouse :material-arrow-right:](clickhouse/index.md)

-   :material-language-python:{ .lg .middle } **django-pgsync**

    <span class="home-tag">Free, open source</span>

    Declare search indexes from your Django models. PGSync catches every write, also the ones that skip signals.

    [Django integration :material-arrow-right:](django/index.md)

</div>

## What is PGSync?

PGSync is a **lightweight middleware** that captures changes from your relational database and writes structured, denormalized documents to your search cluster.

Define your **document schema once** in JSON, and PGSync handles change capture, ordering, and delivery automatically, no custom ETL code required.

<div class="grid cards home-features" markdown>

-   :material-sync:{ .lg .middle } **Change Data Capture**

    ---

    Automatically captures INSERT, UPDATE, and DELETE using logical replication

-   :material-lightning-bolt:{ .lg .middle } **Low Overhead**

    ---

    Minimal impact on database performance

-   :material-shield-check:{ .lg .middle } **Fault Tolerant**

    ---

    Resumes from last checkpoint after crashes

-   :material-file-tree:{ .lg .middle } **Nested Documents**

    ---

    Transform relational data into deeply nested JSON

</div>

## Quick start

<div class="home-steps" markdown>
<div class="home-step" markdown>

<span class="home-step__n">1</span> Install

```console
$ pip install pgsync
```

<p class="home-step__note">Or run it in Docker: <code>docker pull toluaina1/pgsync</code></p>

</div>
<div class="home-step" markdown>

<span class="home-step__n">2</span> Describe the document

```json title="schema.json"
{
  "database": "mydb",
  "index": "books",
  "nodes": {
    "table": "book",
    "children": [{ "table": "author" }]
  }
}
```

</div>
<div class="home-step" markdown>

<span class="home-step__n">3</span> Start the sync

```console
$ pgsync --config schema.json \
    --daemon
```

<p class="home-step__note">PGSync builds the index, then keeps it in sync with each insert, update and delete.</p>

</div>
</div>

<p>PGSync is supported by <a href="https://www.digitalocean.com/?utm_medium=opensource&utm_source=pgsync" rel="sponsored noopener noreferrer">DigitalOcean</a>.</p>
<p>
  <a href="https://www.digitalocean.com/?utm_medium=opensource&utm_source=pgsync" rel="sponsored noopener noreferrer">
    <img
      src="https://opensource.nyc3.cdn.digitaloceanspaces.com/attribution/assets/SVG/DO_Logo_horizontal_blue.svg"
      alt="DigitalOcean"
      width="201"
      loading="lazy"
      decoding="async"
    >
  </a>
</p>
